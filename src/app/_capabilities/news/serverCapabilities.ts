import '@ow-server-only'
import { newsCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { newsOperations } from '@/services/news/operations'

export const newsServerCapabilities = ServerCapabilities.from(newsCapabilities, {
    ...newsOperations,
    search: newsOperations.search(),
})
