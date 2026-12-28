import { Require } from '@/auth/authorizer/Require'
import { oidcRoleDataFieldSchemas, oidcRoleParamsFieldSchemas } from '@/services/auth/oidc/roles/schemas'
import { defineSubContract } from '@/services/serviceContract'
import type { SpecialOidcRoleDeclaration } from './types'

/** Which groups have a role. Whoever decides that decides who gets in where the role is read. */
export const oidcRoleGroupsContract = defineSubContract('oidcRoleGroups', {
    /** The groups there are to choose from. */
    readGroups: {},
    connectGroup: {
        params: oidcRoleParamsFieldSchemas.pick({ roleId: true }),
        data: oidcRoleDataFieldSchemas.pick({ groupId: true }),
    },
    disconnectGroup: { params: oidcRoleParamsFieldSchemas.pick({ roleId: true, groupId: true }) },
})

/** What the owner of a special role implements beside its groups, both with {@link specialOidcRoleEntries}. */
export const specialOidcRoleContract = defineSubContract('specialOidcRole', {
    read: {},
})

/** The entries of a special role in its owner's contract: every one is for its `administersBy`. */
export function specialOidcRoleEntries({ administersBy }: Pick<SpecialOidcRoleDeclaration, 'administersBy'>) {
    const administrator = Require.permission(administersBy)
    return {
        ...specialOidcRoleContract.implement({ authorizers: { read: administrator } }),
        groups: oidcRoleGroupsContract.implement({
            authorizers: { readGroups: administrator, connectGroup: administrator, disconnectGroup: administrator },
        }),
    }
}

/** What `implementSpecialOidcRole` makes for each owner, closing over its declaration. */
export const specialOidcRoleInternalContract = defineSubContract('specialOidcRoleInternal', {
    read: {},
    readGroupIds: {},
    generateFromDeclaration: {},
})
