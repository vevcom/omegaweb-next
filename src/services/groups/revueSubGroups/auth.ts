import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

export const revueAdminOrGroupAdmin = Require.permission('REVUE_ADMIN').or().groupAdmin()

export const revueAdminOrGroupAdminUnlessPensioned = Require.allOf(revueAdminOrGroupAdmin, groupNotPensioned)

export const revueSubGroupAuth = {
    readExpanded: Require.nothing(),
} as const
