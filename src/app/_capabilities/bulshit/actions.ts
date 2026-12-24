'use server'
import { bulshitOperations } from '@/services/bulshit/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createBulshitAction = makeAction(bulshitOperations.create)
export const readBulshitPageAction = makeAction(bulshitOperations.readPage)
