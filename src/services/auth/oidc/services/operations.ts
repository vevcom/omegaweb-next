import '@ow-server-only'
import { oidcServiceContract, oidcServiceInternalContract } from './contract'
import { scopesAvailableForDynamicServices } from './constants'
import { newOidcClientSecret, oidcClientSecretHashOf } from './credentials'
import { specialOidcClientOf, specialOidcServices } from '@/services/auth/oidc/specialServices'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import type { OidcService } from '@/prisma-generated-pn-types'

/**
 * The services that sign their users in through the provider: the dynamic ones, which are rows made on
 * the site, and the special ones, which the code declares and which are only read here.
 */
export const oidcServiceOperations = {
    /** The one answer that holds the secret of the new service, null for a public one. The table has only its hash. */
    create: defineOperation(oidcServiceContract.create, {
        read: false,
        operation: async ({ prisma, data: { withSecret, ...service } }) => {
            // Their hosts are in small letters, and an id that differs by its capitals alone would pass for theirs.
            if (specialOidcClientOf(service.clientId.toLowerCase())) {
                throw new ServiceError('DUPLICATE', [{
                    path: ['clientId'],
                    message: 'En av våre egne tjenester har denne klient-ID-en',
                }])
            }
            const secret = withSecret ? newOidcClientSecret() : null
            await prisma.oidcService.create({
                data: { ...service, secretHash: secret && oidcClientSecretHashOf(secret) },
            })
            return { secret }
        },
    }),

    update: defineOperation(oidcServiceContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.oidcService.update({ where: { id: params.id }, data })
        },
    }),

    /** A new secret in place of the one the service has, which is refused from then on. A public service gets none. */
    renewSecret: defineOperation(oidcServiceContract.renewSecret, {
        read: false,
        operation: async ({ prisma, params }) => {
            const secret = newOidcClientSecret()
            const { count } = await prisma.oidcService.updateMany({
                where: { id: params.id, secretHash: { not: null } },
                data: { secretHash: oidcClientSecretHashOf(secret) },
            })
            if (count === 0) throw new ServiceError('BAD PARAMETERS', 'Fant ingen slik tjeneste med hemmelighet')
            return { secret }
        },
    }),

    destroy: defineOperation(oidcServiceContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.oidcService.delete({ where: { id: params.id } })
        },
    }),

    /** The dynamic services, each with whether it has a secret, and nothing of the secret itself. */
    readAll: defineOperation(oidcServiceContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const services = await prisma.oidcService.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] })
            return services.map(({ secretHash, ...service }) => ({
                ...withAvailableScopes(service),
                hasSecret: secretHash !== null,
            }))
        },
    }),

    /** The special services that are set up, with their clients told in words. */
    readSpecial: defineOperation(oidcServiceContract.readSpecial, {
        read: true,
        operation: () => specialOidcServices
            .map(({ name, scopes, listClients }) => ({ name, scopes, clients: listClients() }))
            .filter(({ clients }) => clients.length > 0),
    }),

    internal: {
        readByClientId: defineSubOperation(oidcServiceInternalContract.readByClientId, {
            read: true,
            operation: async ({ prisma, params: { clientId } }) => {
                const service = await prisma.oidcService.findUnique({ where: { clientId } })
                return service && withAvailableScopes(service)
            },
        }),
    },
} as const

/** The service with the scopes it is truly given: any other the row holds is left out. */
function withAvailableScopes<Service extends Pick<OidcService, 'scopes'>>(service: Service) {
    return { ...service, scopes: scopesAvailableForDynamicServices.filter(scope => service.scopes.includes(scope)) }
}
