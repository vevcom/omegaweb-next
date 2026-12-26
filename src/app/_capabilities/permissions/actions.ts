'use server'
import { permissionOperations } from '@/services/permissions/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateDefaultPermissionsAction = makeAction(permissionOperations.updateDefaultPermissions)
export const updateGroupPermissionAction = makeAction(permissionOperations.updateGroupPermission)
