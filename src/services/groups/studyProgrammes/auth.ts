import { Require } from '@/auth/authorizer/Require'

export const adminOrGroupAdmin = Require.permission('STUDY_PROGRAMME_ADMIN').or().groupAdmin()
