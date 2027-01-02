import {
    createOidcServiceAction,
    destroyOidcServiceAction,
    renewOidcServiceSecretAction,
    updateOidcServiceAction,
} from './actions'
import { oidcServiceContract } from '@/services/auth/oidc/services/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const oidcServiceCapabilities = defineCapabilities(oidcServiceContract, {
    create: createOidcServiceAction,
    update: updateOidcServiceAction,
    renewSecret: renewOidcServiceSecretAction,
    destroy: destroyOidcServiceAction,
})
