import {
    createMailAddressExternalAction,
    destroyMailAddressExternalAction,
    updateMailAddressExternalAction,
} from './actions'
import { mailAddressExternalContract } from '@/services/mail/mailAddressExternal/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const mailAddressExternalCapabilities = defineCapabilities(mailAddressExternalContract, {
    create: createMailAddressExternalAction,
    update: updateMailAddressExternalAction,
    destroy: destroyMailAddressExternalAction,
})
