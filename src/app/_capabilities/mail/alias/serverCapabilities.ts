import '@ow-server-only'
import { mailAliasCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { aliasMailAddressOperations, aliasOperations } from '@/services/mail/alias/operations'

export const mailAliasServerCapabilities = ServerCapabilities.from(mailAliasCapabilities, {
    ...aliasOperations,
    mailAddress: aliasMailAddressOperations,
})
