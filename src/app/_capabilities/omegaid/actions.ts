'use server'
import { omegaIdOperations } from '@/services/omegaid/operations'
import { makeAction } from '@/services/serverAction'

export const generateOmegaIdAction = makeAction(omegaIdOperations.generate)
