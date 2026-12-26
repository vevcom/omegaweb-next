import { readDefaultPermissionsAction, updateDefaultPermissionsAction, updateGroupPermissionAction } from './actions'
import { permissionContract } from '@/services/permissions/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const permissionCapabilities = defineCapabilities(permissionContract, {
    readDefaultPermissions: readDefaultPermissionsAction,
    updateDefaultPermissions: updateDefaultPermissionsAction,
    updateGroupPermission: updateGroupPermissionAction,
})
