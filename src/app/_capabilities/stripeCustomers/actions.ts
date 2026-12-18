'use server'
import { makeAction } from '@/services/serverAction'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'

export const createSetupIntentAction = makeAction(stripeCustomerOperations.createSetupIntent)
export const deleteSavedPaymentMethodAction = makeAction(stripeCustomerOperations.deleteSavedPaymentMethod)
