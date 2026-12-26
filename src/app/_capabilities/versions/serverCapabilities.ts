import '@ow-server-only'
import { versionsCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { versionsOperations } from '@/services/versions/operations'

export const versionsServerCapabilities = ServerCapabilities.from(versionsCapabilities, versionsOperations)
