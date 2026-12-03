import { Require } from '@/auth/authorizer/Require'

export const revueAdmin = Require.permission('REVUE_ADMIN')

export const revueAuth = {
    updateArticle: revueAdmin,
} as const
