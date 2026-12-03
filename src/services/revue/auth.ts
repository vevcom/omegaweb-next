import { Require } from '@/auth/authorizer/Require'

export const revueAdmin = Require.permission('REVUE_ADMIN')

export const revueAuth = {
    create: revueAdmin,
    readMany: Require.nothing(),
    read: Require.nothing(),
    updateArticle: revueAdmin,
} as const
