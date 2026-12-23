import '@ow-server-only'
import { permissionCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { permissionOperations } from '@/services/permissions/operations'

export const permissionServerCapabilities = ServerCapabilities.from(permissionCapabilities, permissionOperations)
