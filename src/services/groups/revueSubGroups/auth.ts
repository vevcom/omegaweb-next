import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

const revueAdminOrGroupAdmin = Require.permission('REVUE_ADMIN').or().groupAdmin()

const revueAdminOrGroupAdminUnlessPensioned = Require.allOf(revueAdminOrGroupAdmin, groupNotPensioned)

export const revueSubGroupAuth = {
    readExpanded: Require.nothing(),
    readAddableUsers: revueAdminOrGroupAdmin,
    addMembers: revueAdminOrGroupAdminUnlessPensioned,
    removeMembers: revueAdminOrGroupAdminUnlessPensioned,
    setMemberAdmin: revueAdminOrGroupAdminUnlessPensioned,
    setMemberTitle: revueAdminOrGroupAdminUnlessPensioned,
    reorderMembers: revueAdminOrGroupAdminUnlessPensioned,
    destroyMembership: revueAdminOrGroupAdminUnlessPensioned,
} as const
