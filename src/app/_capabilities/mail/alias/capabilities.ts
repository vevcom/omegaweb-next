import { mailAliasContract } from '@/services/mail/alias/contract'
import { updateMailAliasAddressAction, updateMailAliasAddressForwardingAction } from '@/services/mail/alias/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const mailAliasCapabilities = defineCapabilities(mailAliasContract, {
    mailAddress: {
        update: updateMailAliasAddressAction,
        updateForwarding: updateMailAliasAddressForwardingAction,
    },
})
