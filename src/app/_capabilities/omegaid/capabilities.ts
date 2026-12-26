import { generateOmegaIdAction } from './actions'
import { omegaIdContract } from '@/services/omegaid/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const omegaIdCapabilities = defineCapabilities(omegaIdContract, {
    generate: generateOmegaIdAction,
})
