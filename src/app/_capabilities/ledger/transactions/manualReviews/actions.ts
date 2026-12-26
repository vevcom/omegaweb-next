'use server'
import { manualReviewOperations } from '@/services/ledger/transactions/manualReviews/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const resolveManualReviewAction = makeAction(manualReviewOperations.resolve)
