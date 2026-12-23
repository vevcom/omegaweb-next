import '@ow-server-only'
import { flairCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { flairOperations } from '@/services/flairs/operations'

export const flairServerCapabilities = ServerCapabilities.from(flairCapabilities, flairOperations)
