import {
    createMailAliasAction,
    destroyMailAliasAction,
    updateMailAliasAddressAction,
    updateMailAliasAddressForwardingAction,
    updateMailAliasDescriptionAction,
    updateMailAliasVisibilityAction,
} from './actions'
import { mailAliasContract } from '@/services/mail/alias/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const mailAliasCapabilities = defineCapabilities(mailAliasContract, {
    create: createMailAliasAction,
    updateDescription: updateMailAliasDescriptionAction,
    destroy: destroyMailAliasAction,
    visibility: { update: updateMailAliasVisibilityAction },
    mailAddress: {
        update: updateMailAliasAddressAction,
        updateForwarding: updateMailAliasAddressForwardingAction,
    },
})
