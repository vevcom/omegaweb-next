import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

const groupAdminOrInterestGroupAdmin = Require.permission('INTEREST_GROUP_ADMIN').or().groupAdmin()

export const groupAdminOrInterestGroupAdminUnlessPensioned = Require.allOf(groupAdminOrInterestGroupAdmin, groupNotPensioned)

/** Kept here, since the groups' shared code reads these authorizers. */
export const interestGroupAuth = {
    readExpanded: Require.permission('INTEREST_GROUP_USE'),
} as const
