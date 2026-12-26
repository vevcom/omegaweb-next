import '@ow-server-only'
import { authCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { authOperations } from '@/services/auth/operations'

export const authServerCapabilities = ServerCapabilities.from(authCapabilities, authOperations)
