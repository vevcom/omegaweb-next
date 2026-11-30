import { Require } from '@/auth/authorizer/Require'

export const omegaMembershipGroupAuth = {
    read: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    readMany: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    readExpanded: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    readUserLevel: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE').or().userId(),
    inferUserLevel: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    updateUserLevel: Require.permission('OMEGA_MEMBERSHIP_GROUP_ADMIN'),
    updateUserOrder: Require.permission('OMEGA_MEMBERSHIP_GROUP_ADMIN'),
} as const
