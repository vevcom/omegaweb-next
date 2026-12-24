'use server'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createQuoteAction = makeAction(omegaquoteOperations.create)
export const readQuotesPageAction = makeAction(omegaquoteOperations.readPage)
