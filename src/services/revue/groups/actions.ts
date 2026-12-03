'use server'
import { revueGroupOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const addRevueGroupToRevueAction = makeAction(revueGroupOperations.addToRevue)
export const removeRevueGroupFromRevueAction = makeAction(revueGroupOperations.removeFromRevue)
export const readRevueGroupMembersAtOrderAction = makeAction(revueGroupOperations.readMembersAtOrder)
