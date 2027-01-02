import { oidcServiceDataFieldSchemas, oidcServiceParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const oidcAdmin = Require.permission('OIDC_ADMIN')
const serviceId = oidcServiceParamsFieldSchemas.pick({ id: true })

export const oidcServiceContract = defineContract('oidcServices', {
    /** The client id, and whether the service has a secret, are chosen here and never changed. */
    create: {
        data: oidcServiceDataFieldSchemas.pick({
            name: true,
            clientId: true,
            redirectUris: true,
            scopes: true,
            withSecret: true,
        }),
        authorizer: oidcAdmin,
    },
    update: {
        params: serviceId,
        data: oidcServiceDataFieldSchemas.pick({
            name: true,
            redirectUris: true,
            scopes: true,
        }),
        authorizer: oidcAdmin,
    },
    /** The roles the service reads, set from those it was shown with. It is told them where it has the scope `roles`. */
    setRoles: {
        params: serviceId,
        data: oidcServiceDataFieldSchemas.pick({ roleIds: true, basedOnRoleIds: true }),
        authorizer: oidcAdmin,
    },
    renewSecret: {
        params: serviceId,
        authorizer: oidcAdmin,
    },
    destroy: {
        params: serviceId,
        authorizer: oidcAdmin,
    },
    readAll: {
        authorizer: oidcAdmin,
    },
    readSpecial: {
        authorizer: oidcAdmin,
    },
})

export const oidcServiceInternalContract = defineSubContract('oidcServicesInternal', {
    readByClientId: { params: oidcServiceParamsFieldSchemas.pick({ clientId: true }) },
})
