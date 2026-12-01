import { apiKeyDataFieldSchemas, apiKeyParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

const baseAuthorizer = Require.permission('APIKEY_ADMIN')

const apiKeyId = apiKeyParamsFieldSchemas.pick({
    id: true,
})

export const apiKeyContract = defineContract('apiKeys', {
    create: {
        data: apiKeyDataFieldSchemas.pick({
            name: true,
        }),
        authorizer: baseAuthorizer,
    },
    read: {
        params: z.union([
            apiKeyId,
            apiKeyParamsFieldSchemas.pick({
                name: true,
            }),
        ]),
        authorizer: baseAuthorizer,
    },
    readMany: {
        authorizer: baseAuthorizer,
    },
    readWithHash: {
        params: apiKeyId,
        authorizer: baseAuthorizer,
    },
    update: {
        params: apiKeyId,
        data: apiKeyDataFieldSchemas.partial().pick({
            name: true,
            expiresAt: true,
            active: true,
            permissions: true,
        }),
        authorizer: baseAuthorizer,
    },
    updateIfExpired: {
        params: apiKeyParamsFieldSchemas.pick({
            id: true,
            expiresAt: true,
            active: true,
        }),
        authorizer: baseAuthorizer,
    },
    destroy: {
        params: apiKeyId,
        authorizer: baseAuthorizer,
    },
})
