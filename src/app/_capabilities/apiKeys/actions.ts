'use server'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createApiKeyAction = makeAction(apiKeyOperations.create)

export const destroyApiKeyAction = makeAction(apiKeyOperations.destroy)

export const updateApiKeyAction = makeAction(apiKeyOperations.update)
