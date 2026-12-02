import { Require } from '@/auth/authorizer/Require'

export const omegaMembershipGroupAuth = {
    readExpanded: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
} as const
