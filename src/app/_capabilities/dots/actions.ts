'use server'
import { dotOperations } from '@/services/dots/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createDotAction = makeAction(dotOperations.create)
export const updateDotAction = makeAction(dotOperations.update)
export const destroyDotAction = makeAction(dotOperations.destroy)
