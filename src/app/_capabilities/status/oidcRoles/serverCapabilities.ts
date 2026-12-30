import '@ow-server-only'
import { statusOidcRoleCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { statusOidcRoleOperations } from '@/services/status/oidcRoles/operations'

export const statusOidcRoleServerCapabilities =
    ServerCapabilities.from(statusOidcRoleCapabilities, statusOidcRoleOperations)
