'use server'
import { revueOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const createRevueAction = makeAction(revueOperations.create)
