import { Require } from '@/auth/authorizer/Require'

const adminOrGroupAdmin = Require.permission('STUDY_PROGRAMME_ADMIN').or().groupAdmin()

export const studyProgrammeAuth = {
    readExpanded: Require.permission('STUDY_PROGRAMME_USE'),
    addMembers: adminOrGroupAdmin,
    removeMembers: adminOrGroupAdmin,
    destroyMembership: adminOrGroupAdmin,
    setMemberAdmin: adminOrGroupAdmin,
    setMemberTitle: adminOrGroupAdmin,
} as const
