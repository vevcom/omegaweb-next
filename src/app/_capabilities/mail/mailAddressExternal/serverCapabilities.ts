import '@ow-server-only'
import { mailAddressExternalCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { mailAddressExternalOperations } from '@/services/mail/mailAddressExternal/operations'

export const mailAddressExternalServerCapabilities = ServerCapabilities.from(
    mailAddressExternalCapabilities,
    mailAddressExternalOperations,
)
