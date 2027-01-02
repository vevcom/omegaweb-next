import { oidcRoleDataFieldSchemas, oidcRoleParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const oidcAdmin = Require.permission('OIDC_ADMIN')
const role = oidcRoleParamsFieldSchemas.pick({ roleId: true })

/** Which groups have a role. Whoever decides that decides who gets in where the role is read. */
export const oidcRoleGroupsContract = defineSubContract('oidcRoleGroups', {
    /** The groups there are to choose from. */
    readGroups: {},
    connectGroup: { params: role, data: oidcRoleDataFieldSchemas.pick({ groupId: true }) },
    disconnectGroup: { params: oidcRoleParamsFieldSchemas.pick({ roleId: true, groupId: true }) },
})

export const oidcRoleContract = defineContract('oidcRoles', {
    /** The name is chosen here and never changed, since the services go by it. */
    create: {
        data: oidcRoleDataFieldSchemas.pick({ name: true, description: true }),
        authorizer: oidcAdmin,
    },
    update: {
        params: role,
        data: oidcRoleDataFieldSchemas.pick({ description: true }),
        authorizer: oidcAdmin,
    },
    destroy: {
        params: role,
        authorizer: oidcAdmin,
    },
    readAll: {
        authorizer: oidcAdmin,
    },
    groups: oidcRoleGroupsContract.implement({
        authorizers: { readGroups: oidcAdmin, connectGroup: oidcAdmin, disconnectGroup: oidcAdmin },
    }),
})

export const oidcRoleInternalContract = defineSubContract('oidcRolesInternal', {
    readNamesForService: { params: oidcRoleParamsFieldSchemas.pick({ serviceId: true, userId: true }) },
})
