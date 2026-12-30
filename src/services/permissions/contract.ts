import {
    allAllowedAsDefault,
    allAllowedAsDefaultMessage,
    permissionDataFieldSchemas,
    permissionParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'
import { defineContract } from '@/services/serviceContract'

export const permissionContract = defineContract('permissions', {
    readDefaultPermissions: {
        authorizer: Require.nothing(),
    },
    readPermissionsOfUser: {
        params: permissionParamsFieldSchemas.pick({
            userId: true,
        }),
        authorizer: Require.permission('PERMISSION_USE').or().userId(),
    },
    readPermissionsOfGroup: {
        params: permissionParamsFieldSchemas.pick({
            groupId: true,
        }),
        authorizer: Require.permission('PERMISSION_USE'),
    },
    readPermissionMatrix: {
        authorizer: Require.permission('PERMISSION_USE'),
    },
    updateDefaultPermissions: {
        data: permissionDataFieldSchemas.pick({
            permissions: true,
            basedOnPermissions: true,
        }).refine(allAllowedAsDefault, allAllowedAsDefaultMessage),
        authorizer: Require.permission('PERMISSION_ADMIN'),
    },
    updatePermissionsOfGroup: {
        params: permissionParamsFieldSchemas.pick({
            groupId: true,
        }),
        data: permissionDataFieldSchemas.pick({
            permissions: true,
            basedOnPermissions: true,
        }),
        authorizer: Require.allOf(Require.permission('PERMISSION_ADMIN'), groupNotPensioned),
    },
})
