'use server'
import { omegawebSearchOperations } from '@/services/omegawebSearch/operations'
import { makeAction } from '@/services/serverAction'

export const omegawebSearchAllAction = makeAction(omegawebSearchOperations.searchAll)
