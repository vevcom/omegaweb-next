'use server'
import { omegawebSearchOperations } from '@/services/omegawebSearch/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const omegawebSearchAllAction = makeAction(omegawebSearchOperations.searchAll)
