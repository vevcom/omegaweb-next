import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import type { Permission, Prisma } from '@/prisma-generated-pn-types'

/**
 * The users holding a permission, as a filter: everyone when it is a default permission, else those with
 * an active membership of a group holding it, as readPermissionsOfUser resolves permissions.
 */
export function holdsPermissionWhere(permission: Permission, defaultPermissions: Permission[]): Prisma.UserWhereInput {
    if (defaultPermissions.includes(permission)) return everyUserWhere
    return {
        memberships: {
            some: {
                active: true,
                group: { permissions: { some: { permission } } },
            },
        },
    }
}
