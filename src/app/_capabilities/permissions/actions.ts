'use server'
import { permissionOperations } from '@/services/permissions/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateDefaultPermissionsAction = makeAction(permissionOperations.updateDefaultPermissions)
export const updatePermissionsOfGroupAction = makeAction(permissionOperations.updatePermissionsOfGroup)
export const updateGroupPermissionAction = makeAction(permissionOperations.updateGroupPermission)
