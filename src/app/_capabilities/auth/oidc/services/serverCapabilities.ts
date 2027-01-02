import '@ow-server-only'
import { oidcServiceCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { oidcServiceOperations } from '@/services/auth/oidc/services/operations'

export const oidcServiceServerCapabilities = ServerCapabilities.from(oidcServiceCapabilities, oidcServiceOperations)
