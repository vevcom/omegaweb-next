'use server'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createOmegaOrderAction = makeAction(omegaOrderOperations.create)
