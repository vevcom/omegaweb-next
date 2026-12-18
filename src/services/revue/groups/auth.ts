import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

const revueAdmin = Require.permission('REVUE_ADMIN')

/** A revue group is pensioned when its sub group is. A committee's pension is its own, and refuses nothing here. */
export const revueAdminUnlessPensioned = Require.allOf(revueAdmin, groupNotPensioned)

export const revueGroupAuth = {
    updateArticleSection: revueAdmin.or().groupAdmin(),
} as const
