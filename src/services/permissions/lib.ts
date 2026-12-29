import { permissionConfig } from './constants'
import { Permission } from '@/prisma-generated-pn-types'

export const permissionLib = {
    allowedAsDefault,
} as const

/**
 * The permissions that may be made default permissions, as `canBeDefault` in `permissionConfig` says.
 * A default permission is held by everyone - visitors who are not logged in too.
 */
function allowedAsDefault(): Permission[] {
    return Object.values(Permission).filter(permission => permissionConfig[permission].canBeDefault)
}
