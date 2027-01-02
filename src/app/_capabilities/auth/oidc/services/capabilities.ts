import {
    createOidcServiceAction,
    destroyOidcServiceAction,
    renewOidcServiceSecretAction,
    setRolesOfOidcServiceAction,
    updateOidcServiceAction,
} from './actions'
import { oidcServiceContract } from '@/services/auth/oidc/services/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const oidcServiceCapabilities = defineCapabilities(oidcServiceContract, {
    create: createOidcServiceAction,
    update: updateOidcServiceAction,
    setRoles: setRolesOfOidcServiceAction,
    renewSecret: renewOidcServiceSecretAction,
    destroy: destroyOidcServiceAction,
})
