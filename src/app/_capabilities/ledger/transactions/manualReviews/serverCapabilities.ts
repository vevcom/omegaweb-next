import '@ow-server-only'
import { manualReviewCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { manualReviewOperations } from '@/services/ledger/transactions/manualReviews/operations'

export const manualReviewServerCapabilities = ServerCapabilities.from(manualReviewCapabilities, manualReviewOperations)
