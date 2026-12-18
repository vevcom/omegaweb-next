'use server'
import { bulshitOperations } from '@/services/bulshit/operations'
import { makeAction } from '@/services/serverAction'

export const createBulshitAction = makeAction(bulshitOperations.create)
export const readBulshitPageAction = makeAction(bulshitOperations.readPage)
