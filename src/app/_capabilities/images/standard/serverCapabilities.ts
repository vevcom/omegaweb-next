import '@ow-server-only'
import { standardImageCollectionCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'

export const standardImageCollectionServerCapabilities = ServerCapabilities.from(
    standardImageCollectionCapabilities,
    standardImageCollectionOperations,
)
