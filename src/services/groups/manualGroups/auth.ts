import { Require } from '@/auth/authorizer/Require'

export const adminOrGroupAdmin = Require.permission('MANUAL_GROUP_ADMIN').or().groupAdmin()

export const manualGroupAuth = {
    readExpanded: Require.permission('MANUAL_GROUP_USE'),
    addMembers: adminOrGroupAdmin,
    removeMembers: adminOrGroupAdmin,
    destroyMembership: adminOrGroupAdmin,
    setMemberAdmin: adminOrGroupAdmin,
    setMemberTitle: adminOrGroupAdmin,
} as const
