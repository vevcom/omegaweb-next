import { permissionConfig } from './constants'
import { Permission } from '@/prisma-generated-pn-types'

export const permissionLib = {
    allowedAsDefault,
    areTheSame,
} as const

/**
 * The permissions that may be made default permissions, as `canBeDefault` in `permissionConfig` says.
 * A default permission is held by everyone - visitors who are not logged in too.
 */
function allowedAsDefault(): Permission[] {
    return Object.values(Permission).filter(permission => permissionConfig[permission].canBeDefault)
}

/** Whether two lists hold the same permissions, in whatever order. */
function areTheSame(some: Permission[], others: Permission[]) {
    return new Set(some).symmetricDifference(new Set(others)).size === 0
}
