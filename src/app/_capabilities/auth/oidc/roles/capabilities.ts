import {
    connectGroupToOidcRoleAction,
    createOidcRoleAction,
    destroyOidcRoleAction,
    disconnectGroupFromOidcRoleAction,
    updateOidcRoleAction,
} from './actions'
import { oidcRoleContract } from '@/services/auth/oidc/roles/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const oidcRoleCapabilities = defineCapabilities(oidcRoleContract, {
    create: createOidcRoleAction,
    update: updateOidcRoleAction,
    destroy: destroyOidcRoleAction,
    groups: {
        connectGroup: connectGroupToOidcRoleAction,
        disconnectGroup: disconnectGroupFromOidcRoleAction,
    },
})
