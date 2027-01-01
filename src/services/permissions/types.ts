import type { permissionCategories } from './constants'
import type { Permission } from '@/prisma-generated-pn-types'

export type PermissionCategory = typeof permissionCategories[number]
export type PermissionInfo = {
    name: string,
    description: string,
    category: PermissionCategory,
    /** Whether the permission may be a default permission, which everyone holds - visitors too. */
    canBeDefault: boolean,
}

/** A group as the pages that show or give its permissions need it. */
export type GroupWithPermissions = {
    id: number,
    name: string,
    permissions: Permission[],
}
