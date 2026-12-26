import { Require } from '@/auth/authorizer/Require'

export const classAuth = {
    readExpanded: Require.permission('CLASS_USE'),
} as const
