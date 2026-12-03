import { Require } from '@/auth/authorizer/Require'

export const dotAuth = {
    readForUser: Require.permission('DOTS_ADMIN').or().userId(),
} as const
