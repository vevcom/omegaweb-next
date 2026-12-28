import { ledgerTransactionParamsFieldSchemas } from './schemas'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { Require } from '@/auth/authorizer/Require'
import { requireBookingHolder } from '@/auth/authorizer/RequireBookingAccess'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

// Both need `{ accounts: LedgerAccountOwnership[] }` supplied via `.data()`.
const ownsEveryAccount = ledgerAccountAccess('LEDGER_ADMIN')
const partyToAnyAccount = ledgerAccountAccess('LEDGER_ADMIN', { mode: 'ANY' })

// One who pays by card alone for what another account is credited is party to no account of the transaction.
// Needs `{ payerId: number | null }` beside the accounts.
const partyOrPayer = partyToAnyAccount.or().ownership<{ payerId: number | null }>(
    ({ session, payerId }) => session.user !== null && session.user.id === payerId
)

// A visitor who pays for a cabin booking is no user, and is known by the secret of the booking.
// Needs `{ booking, providedSecret }` beside the rest.
const partyPayerOrBookingHolder = partyOrPayer.or().allOf(requireBookingHolder())

// Users never need to: the ledger sweeper cancels an abandoned attempt once it is stale.
const cancel = Require.permission('LEDGER_ADMIN')

const transaction = ledgerTransactionParamsFieldSchemas.pick({
    id: true,
})

// Reads are exempt from LEDGER_USE, same as the accounts. Mutations require it.
export const ledgerTransactionContract = defineContract('ledgerTransactions', {
    // Being party to one side of the transaction is enough to view it.
    read: {
        params: transaction,
        authorizer: partyToAnyAccount,
    },

    readStateByPayment: {
        params: ledgerTransactionParamsFieldSchemas
            .pick({ paymentId: true, bookingSecret: true })
            .required({ paymentId: true }),
        authorizer: partyPayerOrBookingHolder,
    },

    cancel: {
        params: transaction,
        authorizer: cancel,
    },

    // Real callers (createPayment/createDeposit) call it internally after authorizing the resource.
    // LEDGER_USE is a safety net, not an ownership check, so admins can still pay for others.
    initiate: {
        params: ledgerTransactionParamsFieldSchemas.pick({ id: true, paidById: true }),
        authorizer: Require.permission('LEDGER_USE').callerIdOrNone(),
    },

    // The client-facing cancel, the exact same check and shape as cancel.
    cancelOwn: {
        params: transaction,
        authorizer: cancel,
    },

    readPage: {
        params: readPageInputSchemaObject(
            ledgerTransactionParamsFieldSchemas.pick({
                createdAt: true,
                id: true,
            }),
            ledgerTransactionParamsFieldSchemas.pick({
                accountId: true,
            }),
        ),
        authorizer: ownsEveryAccount,
    },

    // A system recomputation step, not meant to be called directly by a user. Its real callers
    // (create below, and the Stripe webhook) always skip this authorizer. LEDGER_ADMIN here is a
    // safety net for any other caller.
    advance: {
        params: transaction,
        authorizer: Require.permission('LEDGER_ADMIN'),
    },

    // Also requires owning every debited account; with no debit entries (e.g. a deposit) LEDGER_USE
    // is enough. Read off the requested ids, so an id resolving to no account takes LEDGER_ADMIN.
    // Each of the three cases is an arm of its own, which a refusal in another case does not name.
    create: {
        params: ledgerTransactionParamsFieldSchemas.pick({
            purpose: true,
            ledgerEntries: true,
            paymentId: true,
            description: true,
            eventRegistrationId: true,
            bookingId: true,
            purchaseId: true,
        }),
        authorizer: Require
            .custom<Debits>(onlyIf(noDebits))
            .permission('LEDGER_USE')
            .or()
            .custom<Debits>(onlyIf(someDebitNotFound))
            .permission('LEDGER_USE')
            .permission('LEDGER_ADMIN')
            .or()
            .custom<Debits>(onlyIf(everyDebitFound))
            .permission('LEDGER_USE')
            .allOf(ownsEveryAccount),
    },
})

/** The ids of the debited accounts as requested, and the accounts found for them. */
type Debits = {
    debitLedgerAccountIds: number[],
    accounts: LedgerAccountOwnership[],
}

/** Passes in its case and fails with no message in any other, so a refusal names only its own case's arm. */
function onlyIf(isCase: (debits: Debits) => boolean) {
    return (debits: Debits): true | { success: false } => (isCase(debits) ? true : { success: false })
}

function noDebits({ debitLedgerAccountIds }: Debits) {
    return debitLedgerAccountIds.length === 0
}

function someDebitNotFound({ debitLedgerAccountIds, accounts }: Debits) {
    return debitLedgerAccountIds.length > 0 && accounts.length !== new Set(debitLedgerAccountIds).size
}

function everyDebitFound({ debitLedgerAccountIds, accounts }: Debits) {
    return debitLedgerAccountIds.length > 0 && accounts.length === new Set(debitLedgerAccountIds).size
}
