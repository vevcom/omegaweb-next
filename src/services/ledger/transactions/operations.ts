import '@ow-server-only'
import { ledgerTransactionLib } from './lib'
import { determineTransactionState } from './determineTransactionState'
import { hasPaymentCompletionHook } from './paymentCompletionHooks'
import { ledgerTransactionContract } from './contract'
import { expandedLedgerTransactionIncluder, ledgerTransactionFailures, ledgerTransactionPageOrder } from './constants'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { paymentOperations } from '@/services/ledger/payments/operations'
import { paymentIncluder } from '@/services/ledger/payments/constants'
import {
    resolveAccountOwnership,
    resolveAccountsOwnership,
    resolveTransactionAccounts,
} from '@/services/ledger/accounts/ownership'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { Smorekopp, ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { Prisma as PrismaRuntime } from '@/prisma-generated-pn-client'
import type { ExpandedLedgerTransaction } from './types'
import type { ExpandedPayment } from '@/services/ledger/payments/types'

export const ledgerTransactionOperations = {
    /**
     * Reads a single transaction including its ledger entries, payment and manual transfer (if any).
     */
    read: defineOperation(ledgerTransactionContract.read, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: await resolveTransactionAccounts(prisma, params.id),
        }),
        operation: async ({ prisma, params }) => await prisma.ledgerTransaction.findUniqueOrThrow({
            where: {
                id: params.id,
            },
            include: expandedLedgerTransactionIncluder,
        }),
    }),

    /**
     * Reads the state of the transaction a payment was made for, so a checkout can wait for the
     * Stripe webhook to settle it. A reimbursement reusing the payment comes later, so the first
     * transaction is the one paid for.
     */
    readStateByPayment: defineOperation(ledgerTransactionContract.readStateByPayment, {
        read: true,
        authorizerData: async ({ params, prisma }) => {
            const transaction = await prisma.ledgerTransaction.findFirst({
                where: { paymentId: params.paymentId },
                orderBy: { id: 'asc' },
                select: {
                    id: true,
                    payment: { select: { stripePayment: { select: { paidById: true } } } },
                    booking: { select: { userId: true, secret: true } },
                },
            })
            return {
                accounts: transaction ? await resolveTransactionAccounts(prisma, transaction.id) : [],
                payerId: transaction?.payment?.stripePayment?.paidById ?? null,
                booking: transaction?.booking ?? { userId: null, secret: '' },
                providedSecret: params.bookingSecret,
            }
        },
        operation: async ({ prisma, params }) => {
            const transaction = await prisma.ledgerTransaction.findFirstOrThrow({
                where: { paymentId: params.paymentId },
                orderBy: { id: 'asc' },
                select: { state: true },
            })
            return transaction.state
        },
    }),

    /**
     * Cancels a PENDING transaction and its payment, so a late webhook can't mark it SUCCEEDED.
     * Throws if the transaction has already resolved, even when that happens during the cancel.
     */
    cancel: defineOperation(ledgerTransactionContract.cancel, {
        read: false,
        operation: async ({ prisma, params }) => {
            const transaction: ExpandedLedgerTransaction = await ledgerTransactionOperations.read.internalCall({
                params: { id: params.id },
            })

            if (transaction.state !== 'PENDING') {
                throw new Smorekopp('BAD PARAMETERS', 'Bare en ventende transaksjon kan kanselleres.')
            }

            if (transaction.payment) {
                // Internal: the authorizer above already established the caller may cancel this
                // transaction (a party to it, or LEDGER_ADMIN) - that's the right bar for
                // canceling its payment too, not the payments' own generic LEDGER_USE for cancel.
                await paymentOperations.cancel.internalCall({
                    params: { paymentId: transaction.payment.id },
                })
            }

            const { count } = await prisma.ledgerTransaction.updateMany({
                where: {
                    id: params.id,
                    state: 'PENDING', // Protect against canceling a transaction that just resolved.
                },
                data: {
                    state: 'CANCELED',
                    reason: 'Kansellert.',
                },
            })
            // A concurrent advance() resolved it after the check above, so callers must not act as if it was canceled.
            if (count === 0) {
                throw new Smorekopp('BAD PARAMETERS', 'Bare en ventende transaksjon kan kanselleres.')
            }

            const canceled: ExpandedLedgerTransaction = await ledgerTransactionOperations.read.internalCall({
                params: { id: params.id },
            })
            return canceled
        },
    }),

    /**
     * Starts the transaction's PENDING payment, cancelling the transaction if that fails so it isn't
     * stuck. Use this, not paymentOperations.initiate. Returns the full payment (with its live
     * client secret), or null if the transaction has none. Refuses one that was canceled since it was
     * made, so nobody is told that it went through.
     */
    initiate: defineOperation(ledgerTransactionContract.initiate, {
        read: false,
        authorizerData: ({ params }) => ({ callerId: params.paidById }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, caller }): Promise<ExpandedPayment | null> => {
            const transaction = await ledgerTransactionOperations.read.internalCall({
                params: { id: params.id },
            })
            if (!transaction.payment) return null

            // Both, since a cancel may commit between the reads of the transaction and of its payment.
            if (transaction.state === 'CANCELED' || transaction.payment.state === 'CANCELED') {
                throw new Smorekopp('BAD PARAMETERS', 'Betalingen ble avbrutt før den kom i gang.')
            }

            if (transaction.payment.state !== 'PENDING') {
                return await prisma.payment.findUniqueOrThrow({
                    where: { id: transaction.payment.id },
                    include: paymentIncluder,
                })
            }

            try {
                return await paymentOperations.initiate({
                    params: { paymentId: transaction.payment.id, paidById: params.paidById },
                    caller,
                })
            } catch (error) {
                // Canceled so the payer can start over. If that fails too, the ledger sweeper cancels
                // it once it is stale.
                await ledgerTransactionOperations.cancel.internalCall({ params: { id: params.id } })
                    .catch(() => undefined)
                throw error
            }
        },
    }),

    /**
     * Same as cancel, opening its own transaction around it - for the client-facing cancel
     * button, the only caller that doesn't already run inside one (every other caller, e.g.
     * createPayment, nests cancel in its own). cancel's two writes - its payment's, and the
     * transaction's own - are otherwise only atomic together by accident of whichever
     * transaction happens to already be ambient when it's called. Its entry has cancel's params
     * schema and authorizer: it's the exact same check and shape, not a different operation that happens
     * to look similar.
     */
    cancelOwn: defineOperation(ledgerTransactionContract.cancelOwn, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }): Promise<ExpandedLedgerTransaction> => (
            ledgerTransactionOperations.cancel.internalCall({ params, prisma })
        ),
    }),

    /**
     * Read several ledger transactions including its ledger entries, payment and manual transfer (if any).
     */
    readPage: defineOperation(ledgerTransactionContract.readPage, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, { ledgerAccountId: params.paging.details.accountId })],
        }),
        operation: async ({ prisma, params: { paging } }) => await prisma.ledgerTransaction.findMany({
            ...sortedPageSelection(paging.page, ledgerTransactionPageOrder, {
                ledgerEntries: { some: { ledgerAccountId: paging.details.accountId } },
            }),
            include: expandedLedgerTransactionIncluder,
        }),
    }),

    /**
     * Tries to advance the transactions state to a terminal state.
     * Also, updates the fees if possible.
     */
    advance: defineOperation(ledgerTransactionContract.advance, {
        read: false,
        operation: async ({ prisma, params }) => {
            // Internal: the transaction can span two parties (e.g. buyer and shop group), and an
            // ownership check would reject whichever side isn't the caller.
            let transaction: ExpandedLedgerTransaction = await ledgerTransactionOperations.read.internalCall({
                params: { id: params.id },
            })

            const creditFees = ledgerTransactionLib.calculateCreditFees(transaction.ledgerEntries, transaction.payment)

            // Update credit fees if they could be calculated. Credit fees are null while the payment
            // is pending, since the final fees are unknown until the payment is completed. Written
            // only while still PENDING, so a transaction that settled concurrently keeps its fees.
            if (creditFees) {
                for (const entry of transaction.ledgerEntries.filter(credit => credit.funds > 0)) {
                    await prisma.ledgerEntry.updateMany({
                        where: { id: entry.id, ledgerTransaction: { state: 'PENDING' } },
                        data: { fees: creditFees[entry.ledgerAccountId] },
                    })
                    entry.fees = creditFees[entry.ledgerAccountId] ?? entry.fees
                }
            }

            // Lock the debited accounts before reading their balance, so concurrent advance() calls can't
            // both see enough funds. Sorted to avoid deadlocks; credits can't overdraw an account.
            // NO KEY, since two transactions that each have inserted an entry on the account both hold the key
            // share lock of its foreign key, which FOR UPDATE would have each wait for the other to let go of.
            const debitLedgerAccountIds = Array.from(new Set(transaction.ledgerEntries
                .filter(entry => entry.funds < 0 || (entry.fees ?? 0) < 0)
                .map(entry => entry.ledgerAccountId)))
                .sort((one, other) => one - other)
            if (debitLedgerAccountIds.length > 0) {
                await prisma.$queryRaw`
                    SELECT id FROM "LedgerAccount"
                    WHERE id IN (${PrismaRuntime.join(debitLedgerAccountIds)})
                    ORDER BY id
                    FOR NO KEY UPDATE
                `
            }

            // Live balance, not limited to entries before this id: a later debit that already SUCCEEDED
            // (e.g. while this one sat on a slow checkout) must count too.
            const balances = transaction.ledgerEntries.length > 0
                ? await ledgerAccountOperations.calculateBalances.internalCall({
                    params: {
                        ledgerAccountIds: transaction.ledgerEntries.map(entry => entry.ledgerAccountId),
                    },
                })
                : {}

            // Find frozen accounts, if any, among the involved ledger accounts.
            const frozenAccounts = await prisma.ledgerAccount.findMany({
                where: {
                    id: {
                        in: transaction.ledgerEntries.map(entry => entry.ledgerAccountId),
                    },
                    frozen: true,
                }
            })
            const frozenAccountIds = new Set(frozenAccounts.map(account => account.id))

            let transition = determineTransactionState({ transaction, balances, frozenAccountIds })

            // Only one transaction may succeed with a payment, so claim it atomically on a fresh PENDING ->
            // SUCCEEDED transition. The `where` also accepts this transaction's own earlier claim, so a
            // serialized retry (e.g. a duplicate webhook) doesn't fail.
            if (transaction.state === 'PENDING' && transition.state === 'SUCCEEDED' && transaction.payment) {
                const { count: claimed } = await prisma.payment.updateMany({
                    where: {
                        id: transaction.payment.id,
                        OR: [{ claimedByTransactionId: null }, { claimedByTransactionId: params.id }],
                    },
                    data: { claimedByTransactionId: params.id },
                })
                if (claimed === 0) {
                    transition = { state: 'FAILED', ...ledgerTransactionFailures.paymentAlreadyUsed }
                }
            }

            // We use `updateMany` in stead of just `update` here because
            // we don't want to throw in case the record is not found.
            const { count } = await prisma.ledgerTransaction.updateMany({
                where: {
                    id: params.id,
                    state: 'PENDING', // Protect against changing final state.
                },
                // Requested in the same write as the success, so the payment completion worker only
                // sees it once the success has committed.
                data: {
                    state: transition.state,
                    reason: transition.reason,
                    ...(transition.state === 'SUCCEEDED' && hasPaymentCompletionHook(transaction.purpose) && {
                        completionHookRequestedAt: new Date(),
                    }),
                },
            })

            transaction = await ledgerTransactionOperations.read.internalCall({
                params: { id: params.id },
            })

            // A concurrent cancel() can commit between our claim and the update above (count 0), orphaning
            // the claim so no reimbursement would ever run. Release it, if it is ours.
            if (count === 0 && transaction.state !== 'SUCCEEDED' && transaction.paymentId !== null) {
                await prisma.payment.updateMany({
                    where: { id: transaction.paymentId, claimedByTransactionId: params.id },
                    data: { claimedByTransactionId: null },
                })
            }

            return transaction
        }
    }),

    /**
     * Creates a ledger transaction with the given entries, optionally linked to a payment and/or a
     * manual transfer. Fees and the transaction's lifecycle are handled automatically.
     */
    create: defineOperation(ledgerTransactionContract.create, {
        read: false,
        authorizerData: async ({ params, prisma }) => {
            const debitLedgerAccountIds = params.ledgerEntries
                .filter(entry => entry.funds < 0)
                .map(entry => entry.ledgerAccountId)

            return {
                debitLedgerAccountIds,
                accounts: await resolveAccountsOwnership(prisma, { ledgerAccountIds: debitLedgerAccountIds }),
            }
        },
        operation: async ({ prisma, params, caller }) => {
            // Calculate the balance for all accounts which are going to be deducted.
            const debitEntries = params.ledgerEntries.filter(entry => entry.funds < 0)
            // calculateBalances rejects an empty filter, so skip it when there are no debit
            // entries, as with deposits.
            const balances = debitEntries.length > 0
                ? await ledgerAccountOperations.calculateBalances({
                    params: { ledgerAccountIds: debitEntries.map(entry => entry.ledgerAccountId) },
                    caller,
                })
                : {}

            // Check that the relevant accounts have enough balance to do the transaction.
            // NOTE: This is check is only to avoid calling the db unnecessarily.
            // The actual validation is handled in the `advance` function.
            const hasInsufficientBalance = debitEntries.some(
                entry => (balances[entry.ledgerAccountId]?.amount ?? 0) + entry.funds < 0
            )
            if (hasInsufficientBalance) {
                const { reason, errorCode } = ledgerTransactionFailures.insufficientFunds
                throw new ServiceError(errorCode, reason)
            }

            // Calculate and set fees for the debit entries
            const fees = ledgerTransactionLib.calculateDebitFees(params.ledgerEntries, balances)
            const entries = params.ledgerEntries.map(entry => ({
                ...entry,
                fees: entry.fees ?? fees[entry.ledgerAccountId] ?? null
            }))

            const { id } = await prisma.ledgerTransaction.create({
                data: {
                    purpose: params.purpose,
                    state: 'PENDING',
                    ledgerEntries: {
                        create: entries,
                    },
                    paymentId: params.paymentId,
                    description: params.description,
                    eventRegistrationId: params.eventRegistrationId,
                    bookingId: params.bookingId,
                    purchaseId: params.purchaseId,
                },
                select: {
                    id: true,
                },
            })

            const transaction: ExpandedLedgerTransaction = await ledgerTransactionOperations.advance.internalCall({
                params: {
                    id,
                },
            })

            // Every transition to FAILED gives its reason (see determineTransactionState), which is the
            // message the caller needs, so the fallback is only a safety net.
            if (transaction.state === 'FAILED') {
                throw new ServiceError(
                    ledgerTransactionLib.failureErrorCode(transaction.reason),
                    transaction.reason ?? 'Transaksjonen feilet av ukjent årsak.',
                )
            }

            return transaction
        }
    }),
} as const
