import '@ow-server-only'
import { mailCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { mailOperations } from '@/services/mail/operations'

export const mailServerCapabilities = ServerCapabilities.from(mailCapabilities, mailOperations)
