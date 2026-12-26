import { createApiKeyAction, destroyApiKeyAction, updateApiKeyAction } from './actions'
import { apiKeyContract } from '@/services/apiKeys/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const apiKeyCapabilities = defineCapabilities(apiKeyContract, {
    create: createApiKeyAction,
    update: updateApiKeyAction,
    destroy: destroyApiKeyAction,
})
