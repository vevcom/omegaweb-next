'use server'
import { omegaIdOperations } from '@/services/omegaid/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const generateOmegaIdAction = makeAction(omegaIdOperations.generate)
