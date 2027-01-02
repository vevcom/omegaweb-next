import { requireEveryPermissionOrGroupAdmin } from '@/auth/authorizer/RequireEveryPermissionOrGroupAdmin'
import { Require } from '@/auth/authorizer/Require'
import type { Permission } from '@/prisma-generated-pn-types'

/** Taken beside a group type's own read permission, which may be a default one that a visitor holds too. */
const permissionToReadUsers = 'USERS_USE'

export const groupNotPensioned = Require.custom<{ pensioned: boolean }>(
    ({ pensioned }) => !pensioned,
    { errorMessage: 'Gruppen er pensjonert og kan ikke endres. Gjenopprett den først.' },
)

export function requireReadGroupMembers(groupTypeReadPermission: Permission) {
    return Require.permission(groupTypeReadPermission).permission(permissionToReadUsers)
}

export function requireReadManagedGroupMembers(groupTypeReadPermission: Permission) {
    return requireEveryPermissionOrGroupAdmin([groupTypeReadPermission, permissionToReadUsers])
}

export function requireReadMembershipsOfUser(groupTypeReadPermission: Permission) {
    return Require.userId().or().permission(groupTypeReadPermission).permission(permissionToReadUsers)
}
