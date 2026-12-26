import '@ow-server-only'
import { articleCategoryCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { articleCategoryOperations } from '@/services/articleCategories/operations'

export const articleCategoryServerCapabilities = ServerCapabilities.from(
    articleCategoryCapabilities,
    articleCategoryOperations,
)
