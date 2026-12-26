import '@ow-server-only'
import { cabinArticleCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { cabinArticleOperations } from '@/services/cabin/article/operations'

export const cabinArticleServerCapabilities = ServerCapabilities.from(cabinArticleCapabilities, cabinArticleOperations)
