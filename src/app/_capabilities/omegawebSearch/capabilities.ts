import { omegawebSearchAllAction } from './actions'
import { omegawebSearchContract } from '@/services/omegawebSearch/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const omegawebSearchCapabilities = defineCapabilities(omegawebSearchContract, {
    searchAll: omegawebSearchAllAction,
})
