import { paymentParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const paymentContract = defineContract('ledgerPayments', {
    // A payment collected through Stripe, which initiate starts.
    create: {
        params: paymentParamsFieldSchemas.pick({
            funds: true,
            descriptionLong: true,
            descriptionShort: true,
            manualFees: true,
        }),
        authorizer: Require.permission('LEDGER_USE'),
    },

    // The one place the "MANUAL requires LEDGER_ADMIN" authorizer rule lives: MANUAL payments mark
    // themselves SUCCEEDED immediately with a caller-supplied fee and no real payment ever
    // collected, so every caller of a manual payment - deposits, payouts, event/cabin payments,
    // and any future one - gets this for free instead of having to re-implement it themselves.
    createManual: {
        params: paymentParamsFieldSchemas.pick({
            funds: true,
            descriptionLong: true,
            descriptionShort: true,
            manualFees: true,
            bankAccountNumber: true,
        }),
        authorizer: Require.permission('LEDGER_USE').permission('LEDGER_ADMIN'),
    },

    // Starts real payment collection. Operates on a paymentId before any ledger entries exist,
    // so there is no account to check ownership against. Like cancel, it takes any paymentId, which
    // is safe only while both stay internal: no action exposes them, and their callers authorize
    // whatever the payment is for first.
    initiate: {
        params: paymentParamsFieldSchemas.pick({
            paymentId: true,
            paidById: true,
        }),
        authorizer: Require.permission('LEDGER_USE').callerIdOrNone(),
    },

    // Cancels a still-pending payment attempt (e.g. an abandoned Stripe checkout). Same bar as
    // initiate - no account exists to check ownership against at this stage either.
    cancel: {
        params: paymentParamsFieldSchemas.pick({
            paymentId: true,
        }),
        authorizer: Require.permission('LEDGER_USE'),
    },
})
