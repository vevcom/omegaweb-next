import { omegaMembershipGroupContract } from '@/services/groups/omegaMembershipGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const omegaMembershipGroupCapabilities = defineCapabilities(omegaMembershipGroupContract, {})
