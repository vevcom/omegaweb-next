import { stripeCustomerParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

// Creating a Stripe customer, a checkout session or a setup intent all stay strictly
// self-service. None of these may be used to pay, or save a new payment method, on another
// user's behalf, not even by admins. Listing and deleting saved payment methods are exempted
// for LEDGER_ADMIN, so admins can audit or clean up cards without being able to spend them.
const userIdOrLedgerAdmin = Require.permission('LEDGER_ADMIN').or().userId()

const customerUser = stripeCustomerParamsFieldSchemas.pick({
    userId: true,
})

export const stripeCustomerContract = defineContract('stripeCustomers', {
    readOrCreate: {
        params: customerUser,
        authorizer: Require.userId(),
    },
    createSession: {
        params: customerUser,
        authorizer: Require.userId(),
    },
    createSetupIntent: {
        params: customerUser,
        authorizer: Require.userId(),
    },

    readSavedPaymentMethods: {
        params: customerUser,
        authorizer: userIdOrLedgerAdmin,
    },
    deleteSavedPaymentMethod: {
        params: stripeCustomerParamsFieldSchemas.pick({
            userId: true,
            paymentMethodId: true,
        }),
        authorizer: userIdOrLedgerAdmin,
    },
})
