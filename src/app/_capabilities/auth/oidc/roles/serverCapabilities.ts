import '@ow-server-only'
import { oidcRoleCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'

export const oidcRoleServerCapabilities = ServerCapabilities.from(oidcRoleCapabilities, oidcRoleOperations)
