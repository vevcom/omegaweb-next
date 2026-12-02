import { updateOmegaMembershipUserLevelAction, updateOmegaMembershipUserOrderAction } from './actions'
import { omegaMembershipGroupContract } from '@/services/groups/omegaMembershipGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const omegaMembershipGroupCapabilities = defineCapabilities(omegaMembershipGroupContract, {
    updateUserLevel: updateOmegaMembershipUserLevelAction,
    updateUserOrder: updateOmegaMembershipUserOrderAction,
})
