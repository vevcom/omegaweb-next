import { adminOrGroupAdmin, studyProgrammeAuth } from './auth'
import { studyProgrammeDataFieldSchemas, studyProgrammeParamsFieldSchemas } from './schemas'
import {
    groupMemberManagementContract,
    groupStraightAwayMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

const studyProgramme = studyProgrammeDataFieldSchemas.pick({
    name: true,
    code: true,
    instituteCode: true,
    classLevel: true,
    yearsLength: true,
    partOfOmega: true,
})

const studyProgrammeId = studyProgrammeParamsFieldSchemas.pick({
    id: true,
})

const user = studyProgrammeParamsFieldSchemas.pick({
    userId: true,
})

export const studyProgrammeContract = defineContract('studyProgrammes', {
    create: {
        data: studyProgramme,
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    upsertMany: {
        data: z.object({
            studyProgrammes: studyProgramme.array(),
        }),
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    readFeideReturnedForUser: {
        params: user,
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    recordFeideReturnedForUser: {
        params: user,
        data: studyProgrammeDataFieldSchemas.pick({ studyProgrammeIds: true }),
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    read: {
        params: studyProgrammeId,
        authorizer: Require.permission('STUDY_PROGRAMME_USE'),
    },
    readMany: {
        authorizer: Require.permission('STUDY_PROGRAMME_USE'),
    },
    update: {
        params: studyProgrammeId,
        data: studyProgramme.partial(),
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    destroy: {
        params: studyProgrammeId,
        authorizer: Require.permission('STUDY_PROGRAMME_ADMIN'),
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: studyProgrammeAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('STUDY_PROGRAMME_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('STUDY_PROGRAMME_USE'),
        },
    }),
    members: groupMemberManagementContract.implement({
        authorizers: {
            addMembers: adminOrGroupAdmin,
            removeMembers: adminOrGroupAdmin,
            setMemberAdmin: adminOrGroupAdmin,
            setMemberTitle: adminOrGroupAdmin,
            destroyMembership: adminOrGroupAdmin,
        },
    }),
    migration: groupStraightAwayMigrationContract.implement({
        authorizers: {
            migrateGroups: Require.permission('STUDY_PROGRAMME_ADMIN'),
        },
    }),
})
