'use server'
import { permissionOperations } from '@/services/permissions/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readPermissionMatrixPageAction = makeAction(permissionOperations.readPermissionMatrixPage)
export const updateDefaultPermissionsAction = makeAction(permissionOperations.updateDefaultPermissions)
export const updatePermissionsOfGroupAction = makeAction(permissionOperations.updatePermissionsOfGroup)
