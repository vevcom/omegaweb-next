import { mailAliasAuth } from './auth'
import { mailAliasSchemas } from './schemas'
import { mailAddressContract } from '@/services/mail/address/contract'
import { defineContract } from '@/services/serviceContract'

export const mailAliasContract = defineContract('mailAliases', {
    mailAddress: mailAddressContract.implement({
        implementationParams: mailAliasSchemas.params.mailAddress,
        authorizers: {
            read: mailAliasAuth.readMailAddress,
            update: mailAliasAuth.updateMailAddress,
            updateForwarding: mailAliasAuth.updateMailAddressForwarding,
        },
    }),
})
