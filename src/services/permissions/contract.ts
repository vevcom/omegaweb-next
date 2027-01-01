import {
    allAllowedAsDefault,
    allAllowedAsDefaultMessage,
    permissionDataFieldSchemas,
    permissionParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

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
    readNamesOfGroups: {
        authorizer: Require.permission('PERMISSION_USE'),
    },
    readPermissionMatrixPage: {
        params: readPageInputSchemaObject(permissionParamsFieldSchemas.pick({
            groupId: true,
        }), z.undefined()),
        authorizer: Require.permission('PERMISSION_USE'),
    },
    updateDefaultPermissions: {
        data: permissionDataFieldSchemas.pick({
            permissions: true,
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
        authorizer: Require.permission('PERMISSION_ADMIN'),
    },
})
