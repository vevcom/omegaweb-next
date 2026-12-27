'use server'
import { versionsOperations } from '@/services/versions/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readVersionsPageAction = makeAction(versionsOperations.readPage)
