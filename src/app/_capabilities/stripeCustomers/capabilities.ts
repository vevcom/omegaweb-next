import { createSetupIntentAction, deleteSavedPaymentMethodAction } from './actions'
import { stripeCustomerContract } from '@/services/stripeCustomers/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const stripeCustomerCapabilities = defineCapabilities(stripeCustomerContract, {
    createSetupIntent: createSetupIntentAction,
    deleteSavedPaymentMethod: deleteSavedPaymentMethodAction,
})
