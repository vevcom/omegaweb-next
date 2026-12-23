import '@ow-server-only'
import { apiKeyCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { apiKeyOperations } from '@/services/apiKeys/operations'

export const apiKeyServerCapabilities = ServerCapabilities.from(apiKeyCapabilities, apiKeyOperations)
