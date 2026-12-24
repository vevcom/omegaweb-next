'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'

export const createSetupIntentAction = makeAction(stripeCustomerOperations.createSetupIntent)
export const deleteSavedPaymentMethodAction = makeAction(stripeCustomerOperations.deleteSavedPaymentMethod)
