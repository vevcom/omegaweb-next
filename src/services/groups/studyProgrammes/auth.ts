import { Require } from '@/auth/authorizer/Require'

export const adminOrGroupAdmin = Require.permission('STUDY_PROGRAMME_ADMIN').or().groupAdmin()

export const studyProgrammeAuth = {
    readExpanded: Require.permission('STUDY_PROGRAMME_USE'),
} as const
