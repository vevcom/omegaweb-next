import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

export const adminOrGroupAdminUnlessPensioned = Require.allOf(
    Require.permission('MANUAL_GROUP_ADMIN').or().groupAdmin(),
    groupNotPensioned,
)

export const adminUnlessPensioned = Require.allOf(Require.permission('MANUAL_GROUP_ADMIN'), groupNotPensioned)

export const manualGroupAuth = {
    readExpanded: Require.permission('MANUAL_GROUP_USE'),
    addMembers: adminOrGroupAdminUnlessPensioned,
    removeMembers: adminOrGroupAdminUnlessPensioned,
    destroyMembership: adminOrGroupAdminUnlessPensioned,
    setMemberAdmin: adminOrGroupAdminUnlessPensioned,
    setMemberTitle: adminOrGroupAdminUnlessPensioned,
} as const
