import { depositData, depositParams, payoutData, payoutParams } from './schemas'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

// Needs `{ accounts: LedgerAccountOwnership[] }` supplied via `.data()`.
const ownsEveryAccount = ledgerAccountAccess('LEDGER_ADMIN')

export const ledgerMovementContract = defineContract('ledgerMovements', {
    // A deposit only credits the account, but it starts a real payment collection charged to the
    // caller, so it takes a logged-in user depositing to an account they own. LEDGER_ADMIN may
    // deposit to any account. The MANUAL-requires-LEDGER_ADMIN authorizer rule lives once, in the payments'
    // createManual - createDeposit's own call to it, made for the caller, enforces it there.
    createDeposit: {
        params: depositParams,
        data: depositData,
        authorizer: Require.user().permission('LEDGER_USE').callerId().allOf(ownsEveryAccount),
    },

    // A payout debits the account, so ownership is required in addition to LEDGER_USE.
    createPayout: {
        params: payoutParams,
        data: payoutData,
        authorizer: Require.permission('LEDGER_USE').allOf(ownsEveryAccount),
    },
})
