'use server'
import { dotOperations } from '@/services/dots/operations'
import { makeAction } from '@/services/serverAction'

export const createDotAction = makeAction(dotOperations.create)
export const updateDotAction = makeAction(dotOperations.update)
export const destroyDotAction = makeAction(dotOperations.destroy)
