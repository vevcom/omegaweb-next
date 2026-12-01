import { Require } from '@/auth/authorizer/Require'

const adminOrGroupAdmin = Require.permission('STUDY_PROGRAMME_ADMIN').or().groupAdmin()

export const studyProgrammeAuth = {
    create: Require.permission('STUDY_PROGRAMME_ADMIN'),
    upsertMany: Require.permission('STUDY_PROGRAMME_ADMIN'),
    readFeideReturnedForUser: Require.permission('STUDY_PROGRAMME_ADMIN'),
    recordFeideReturnedForUser: Require.permission('STUDY_PROGRAMME_ADMIN'),
    read: Require.permission('STUDY_PROGRAMME_USE'),
    readMany: Require.permission('STUDY_PROGRAMME_USE'),
    readExpanded: Require.permission('STUDY_PROGRAMME_USE'),
    update: Require.permission('STUDY_PROGRAMME_ADMIN'),
    addMembers: adminOrGroupAdmin,
    removeMembers: adminOrGroupAdmin,
    destroyMembership: adminOrGroupAdmin,
    setMemberAdmin: adminOrGroupAdmin,
    setMemberTitle: adminOrGroupAdmin,
    destroy: Require.permission('STUDY_PROGRAMME_ADMIN'),
} as const
