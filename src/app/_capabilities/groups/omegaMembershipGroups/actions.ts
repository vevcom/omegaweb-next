'use server'

import { makeAction } from '@/lib/capabilities/makeAction'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'

export const updateOmegaMembershipUserLevelAction = makeAction(omegaMembershipGroupOperations.updateUserLevel)
export const updateOmegaMembershipUserOrderAction = makeAction(omegaMembershipGroupOperations.updateUserOrder)
