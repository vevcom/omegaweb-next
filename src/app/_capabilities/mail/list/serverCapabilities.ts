import '@ow-server-only'
import { mailingListCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { mailingListOperations } from '@/services/mail/list/operations'

export const mailingListServerCapabilities = ServerCapabilities.from(mailingListCapabilities, mailingListOperations)
