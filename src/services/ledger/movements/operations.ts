import '@ow-server-only'
import { ledgerMovementContract } from './contract'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { paymentOperations } from '@/services/ledger/payments/operations'
import { resolveAccountOwnership } from '@/services/ledger/accounts/resolveOwnership'
import { defineOperation } from '@/services/serviceOperation'
import type { ExpandedPayment } from '@/services/ledger/payments/types'

/**
 * `ledgerTransactionOperations.create` returns a payment without its clientSecret. The callers here
 * created the payment themselves, so swap in the full one for their modal to read.
 */
function withFullPayment<Transaction extends { payment: unknown }>(
    transaction: Transaction,
    payment: ExpandedPayment
): Omit<Transaction, 'payment'> & { payment: ExpandedPayment } {
    return { ...transaction, payment }
}

// `ledgerMovementOperations` provides functions to orchestrate account related actions,
// such as depositing funds or creating payouts. If the ledger is needed for
// other purposes, such as creating a transaction, it should be done through
// `ledgerTransactionOperations`.
//
// The payment and the transaction are made for the caller, so their own authorizers judge who asked.
export const ledgerMovementOperations = {
    /**
     * Creates a deposit transaction, which is a deposit of funds into the ledger.
     *
     * @params data.funds The amount to be deposited, at least STRIPE_MINIMUM_PAYMENT_AMOUNT when paying by card.
     * @params params.ledgerAccountId The ID of the ledger account where the funds will be deposited.
     *
     * @return The created transaction representing the deposit operation.
     */
    createDeposit: defineOperation(ledgerMovementContract.createDeposit, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            callerId: params.paidById,
            accounts: [await resolveAccountOwnership(prisma, { ledgerAccountId: params.ledgerAccountId })],
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data, caller }) => {
            const created = await prisma.$transaction(async tx => {
                const paymentParams = {
                    funds: data.funds,
                    manualFees: data.manualFees,
                    descriptionLong: 'Innskudd til veven',
                    descriptionShort: 'Innskudd',
                }
                const payment = data.provider === 'MANUAL'
                    ? await paymentOperations.createManual({ params: paymentParams, prisma: tx, caller })
                    : await paymentOperations.create({ params: paymentParams, prisma: tx, caller })

                const transaction = await ledgerTransactionOperations.create({
                    params: {
                        purpose: 'DEPOSIT',
                        ledgerEntries: [{
                            ledgerAccountId: params.ledgerAccountId,
                            funds: data.funds,
                        }],
                        paymentId: payment.id,
                        description: data.provider === 'MANUAL' ? data.description : undefined,
                    },
                    prisma: tx,
                    caller,
                })

                return { transaction, payment }
            })

            // Returns the live clientSecret for the deposit's card payment. If starting the payment
            // fails, initiate cancels the deposit.
            const resolvedPayment = await ledgerTransactionOperations.initiate.internalCall({
                params: { id: created.transaction.id, paidById: params.paidById },
            })
            // createDeposit always attaches a payment, so this can never come back null.
            return withFullPayment(created.transaction, resolvedPayment!)
        }
    }),

    /**
     * Creates a payout transaction, which is a withdrawal of funds from the ledger.
     *
     * @params data.funds The amount to be withdrawn.
     * @params data.fees The fees associated with the payout.
     * @params params.ledgerAccountId The ID of the ledger account from which the funds will be withdrawn.
     *
     * @returns The created transaction representing the payout operation.
     */
    createPayout: defineOperation(ledgerMovementContract.createPayout, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            accounts: [await resolveAccountOwnership(prisma, { ledgerAccountId: params.ledgerAccountId })],
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data, caller }) => {
            const payment = await paymentOperations.createManual({
                params: {
                    descriptionLong: 'Utbetaling fra veven',
                    descriptionShort: 'Utbetaling',
                    funds: -data.funds,
                    manualFees: -data.fees,
                },
                prisma,
                caller,
            })

            // A payout is a manual payment, which paymentOperations.createManual reserves for LEDGER_ADMIN, so the
            // description given is always an admin's.
            const transaction = await ledgerTransactionOperations.create({
                params: {
                    purpose: 'PAYOUT',
                    ledgerEntries: [{
                        ledgerAccountId: params.ledgerAccountId,
                        funds: -data.funds,
                        fees: -data.fees,
                    }],
                    paymentId: payment.id,
                    description: data.description,
                },
                prisma,
                caller,
            })

            // The caller's own modal reads payment.stripePayment off this response directly.
            return withFullPayment(transaction, payment)
        }
    }),
} as const
