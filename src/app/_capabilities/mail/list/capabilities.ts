import {
    createMailingListAction,
    destroyMailingListAction,
    updateMailingListAction,
    updateMailingListVisibilityAction,
} from './actions'
import { mailingListContract } from '@/services/mail/list/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const mailingListCapabilities = defineCapabilities(mailingListContract, {
    create: createMailingListAction,
    update: updateMailingListAction,
    destroy: destroyMailingListAction,
    visibility: { update: updateMailingListVisibilityAction },
})
