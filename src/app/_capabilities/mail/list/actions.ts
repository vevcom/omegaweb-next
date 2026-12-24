'use server'
import { mailingListOperations } from '@/services/mail/list/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createMailingListAction = makeAction(mailingListOperations.create)
export const updateMailingListAction = makeAction(mailingListOperations.update)
export const updateMailingListVisibilityAction = makeAction(mailingListOperations.visibility.update)
export const destroyMailingListAction = makeAction(mailingListOperations.destroy)
