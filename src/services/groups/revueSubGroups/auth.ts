import { Require } from '@/auth/authorizer/Require'

const revueAdminOrGroupAdmin = Require.permission('REVUE_ADMIN').or().groupAdmin()

export const revueSubGroupAuth = {
    readExpanded: Require.nothing(),
    readAddableUsers: revueAdminOrGroupAdmin,
    addMembers: revueAdminOrGroupAdmin,
    removeMembers: revueAdminOrGroupAdmin,
    setMemberAdmin: revueAdminOrGroupAdmin,
    setMemberTitle: revueAdminOrGroupAdmin,
    reorderMembers: revueAdminOrGroupAdmin,
    destroyMembership: revueAdminOrGroupAdmin,
} as const
