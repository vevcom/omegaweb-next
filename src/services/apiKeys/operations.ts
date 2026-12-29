import '@ow-server-only'
import { apiKeyContract } from './contract'
import { apiKeyHashAndEncrypt } from './hashEncryptKey'
import { encodeApiKey } from './apiKeyEncoder'
import { apiKeyFieldsToExpose, apiKeyLength } from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'
import crypto from 'crypto'
import type { ApiKeyFiltered, ApiKeyFilteredWithKey } from './types'
import type { Models, Shape } from '@/prisma/types'

/**
 * Updates the active status of an api key if it has expired, i.e. if the expiresAt date is in the past.
 * This method is used when reading api keys to ensure that the active status is correct.
 *
 * Note: This operaiton is only used internally.
 */
const updateIfExpired = defineOperation(apiKeyContract.updateIfExpired, {
    read: false,
    operation: async ({ prisma, params: apiKey }) => {
        if (!apiKey.expiresAt || apiKey.expiresAt > new Date()) return { active: apiKey.active }
        logger.info('Deactivating expired api key', { id: apiKey.id })

        return await orNotFound(
            prisma8Of(prisma).orm.public.ApiKey
                .whereUnique({ id: apiKey.id })
                .select('active')
                .updateFirst({ active: false })
        )
    }
})

export const apiKeyOperations = {
    create: defineOperation(apiKeyContract.create, {
        read: false,
        operation: async ({ prisma, data }): Promise<ApiKeyFilteredWithKey> => {
            const NODE_ENV = process.env.NODE_ENV
            const prepend = NODE_ENV === 'production' ? 'prod' : 'dev'

            const key = prepend + crypto.randomBytes(apiKeyLength - prepend.length).toString('hex')
            const keyHashEncrypted = await apiKeyHashAndEncrypt(key)

            const apiKey = await prisma8Of(prisma).orm.public.ApiKey
                .select(...apiKeyFieldsToExpose)
                .create({
                    keyHashEncrypted,
                    name: data.name,
                    active: true,
                })
            return { ...listingPermissions(apiKey), key: encodeApiKey({ key, id: apiKey.id }) }
        }
    }),
    read: defineOperation(apiKeyContract.read, {
        read: false,
        operation: async ({ prisma, params }): Promise<ApiKeyFiltered> => {
            const apiKey = await prisma8Of(prisma).orm.public.ApiKey
                .where('id' in params ? { id: params.id } : { name: params.name })
                .select(...apiKeyFieldsToExpose)
                .first()

            if (!apiKey) throw new ServiceError('BAD PARAMETERS', 'API-nøkkelen finnes ikke')
            return {
                ...listingPermissions(apiKey),
                ...await updateIfExpired.internalCall({
                    params: apiKey,
                })
            }
        }
    }),
    readMany: defineOperation(apiKeyContract.readMany, {
        read: false,
        operation: async ({ prisma }): Promise<ApiKeyFiltered[]> => {
            const apiKeys = await prisma8Of(prisma).orm.public.ApiKey
                .select(...apiKeyFieldsToExpose)
                .orderBy(apiKey => apiKey.name.asc())
                .all()
            // Prisma 8 orders by no boolean.
            const activeFirst = apiKeys.toSorted((one, other) => Number(other.active) - Number(one.active))

            return await Promise.all(activeFirst.map(async apiKey => ({
                ...listingPermissions(apiKey),
                ...await updateIfExpired.internalCall({
                    params: apiKey,
                })
            })))
        }
    }),
    readWithHash: defineOperation(apiKeyContract.readWithHash, {
        read: false,
        operation: async ({ prisma, params }) => {
            const apiKey = await prisma8Of(prisma).orm.public.ApiKey
                .whereUnique({ id: params.id })
                .select('keyHashEncrypted', 'active', 'expiresAt', 'id', 'permissions')
                .firstOrThrow()

            return {
                ...listingPermissions(apiKey),
                ...await updateIfExpired.internalCall({
                    params: apiKey,
                }),
            }
        }
    }),
    update: defineOperation(apiKeyContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            if (data.active && data.expiresAt && data.expiresAt < new Date()) {
                throw new ServiceError('BAD PARAMETERS', 'Hvis du vil aktivere en nøkkel, kan den ikke ha utløpt')
            }

            return await orNotFound(
                prisma8Of(prisma).orm.public.ApiKey.whereUnique({ id: params.id }).select('name').updateFirst(data)
            )
        },
    }),
    destroy: defineOperation(apiKeyContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }): Promise<void> => {
            const apiKeyToDestroy = prisma8Of(prisma).orm.public.ApiKey.whereUnique({ id: params.id }).select('active')
            const { active } = await apiKeyToDestroy.firstOrThrow()

            if (active) {
                throw new ServiceError('BAD PARAMETERS', 'Du kan ikke slette en aktiv nøkkel - deaktiver den først')
            }

            await orNotFound(apiKeyToDestroy.deleteFirst())
        }
    }),
} as const

/** The key with its list of permissions, which the database holds as null for a key that was given none. */
function listingPermissions<Key extends Pick<Shape<Models.public_ApiKey>, 'permissions'>>(apiKey: Key) {
    return { ...apiKey, permissions: (apiKey.permissions ?? []).filter(permission => permission !== null) }
}
