import '@ow-server-only'
import { oidcServiceContract, oidcServiceInternalContract } from './contract'
import { scopesAvailableForDynamicServices } from './constants'
import { newOidcClientSecret, oidcClientSecretHashOf } from './credentials'
import { specialOidcClientOf, specialOidcServices } from '@/services/auth/oidc/specialServices'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import type { OidcService, Prisma } from '@/prisma-generated-pn-types'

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

    setRoles: defineOperation(oidcServiceContract.setRoles, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data: { roleIds, basedOnRoleIds } }) => {
            await lockService(prisma, params.id)
            const { roles } = await prisma.oidcService.findUniqueOrThrow({
                where: { id: params.id }, select: { roles: { select: { roleId: true } } },
            })
            const basedOn = new Set(basedOnRoleIds)
            if (roles.length !== basedOn.size || roles.some(({ roleId }) => !basedOn.has(roleId))) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Noen andre har lagret rollene siden du åpnet dem. Last inn siden på nytt.',
                )
            }
            await prisma.oidcService.update({
                where: { id: params.id },
                data: { roles: { deleteMany: {}, create: roleIds.map(roleId => ({ roleId })) } },
            })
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

    /** The dynamic services, each with the roles it reads and whether it has a secret, and nothing of the secret itself. */
    readAll: defineOperation(oidcServiceContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const services = await prisma.oidcService.findMany({
                orderBy: [{ name: 'asc' }, { id: 'asc' }],
                include: { roles: { select: { role: true }, orderBy: { role: { name: 'asc' } } } },
            })
            return services.map(({ secretHash, roles, ...service }) => ({
                ...withAvailableScopes(service),
                roles: roles.map(({ role: { id, name } }) => ({ id, name })),
                hasSecret: secretHash !== null,
            }))
        },
    }),

    /** The special services that are set up, with their clients told in words. */
    readSpecial: defineOperation(oidcServiceContract.readSpecial, {
        read: true,
        operation: () => specialOidcServices
            .map(({ name, scopes, roles, listClients }) => ({ name, scopes, roles, clients: listClients() }))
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

/** Keeps the roles of the service as they are until the transaction ends: whatever changes them takes this first. */
async function lockService(prisma: Prisma.TransactionClient, id: number) {
    await prisma.$queryRaw`SELECT id FROM "OidcService" WHERE id = ${id} FOR NO KEY UPDATE`
}

/** The service with the scopes it is truly given: any other the row holds is left out. */
function withAvailableScopes<Service extends Pick<OidcService, 'scopes'>>(service: Service) {
    return { ...service, scopes: scopesAvailableForDynamicServices.filter(scope => service.scopes.includes(scope)) }
}
