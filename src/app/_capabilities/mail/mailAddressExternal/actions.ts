'use server'
import { mailAddressExternalOperations } from '@/services/mail/mailAddressExternal/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createMailAddressExternalAction = makeAction(mailAddressExternalOperations.create)
export const updateMailAddressExternalAction = makeAction(mailAddressExternalOperations.update)
export const destroyMailAddressExternalAction = makeAction(mailAddressExternalOperations.destroy)
