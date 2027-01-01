import { readPermissionMatrixPageAction, updateDefaultPermissionsAction, updatePermissionsOfGroupAction } from './actions'
import { permissionContract } from '@/services/permissions/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const permissionCapabilities = defineCapabilities(permissionContract, {
    readPermissionMatrixPage: readPermissionMatrixPageAction,
    updateDefaultPermissions: updateDefaultPermissionsAction,
    updatePermissionsOfGroup: updatePermissionsOfGroupAction,
})
