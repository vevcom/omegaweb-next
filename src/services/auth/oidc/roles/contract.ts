import { oidcRoleDataFieldSchemas, oidcRoleParamsFieldSchemas } from './schemas'
import { oidcRoleGroupsContract } from './subservice/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const oidcAdmin = Require.permission('OIDC_ADMIN')
const role = oidcRoleParamsFieldSchemas.pick({ roleId: true })

/** The dynamic roles, but for the read of the special ones, which their owners administer. */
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
    /** A dynamic service may be let read a special role, so whoever chooses that sees them, with their groups. */
    readSpecial: {
        authorizer: oidcAdmin,
    },
    groups: oidcRoleGroupsContract.implement({
        authorizers: { readGroups: oidcAdmin, connectGroup: oidcAdmin, disconnectGroup: oidcAdmin },
    }),
})

export const oidcRoleInternalContract = defineSubContract('oidcRolesInternal', {
    readNamesForService: { params: oidcRoleParamsFieldSchemas.pick({ serviceId: true, userId: true }) },
    readNamesAmongSpecial: { params: oidcRoleParamsFieldSchemas.pick({ special: true, userId: true }) },
})
