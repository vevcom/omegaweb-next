import { studyProgrammeAuth } from './auth'
import { groupStraightAwayMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const studyProgrammeContract = defineContract('studyProgrammes', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: studyProgrammeAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('STUDY_PROGRAMME_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('STUDY_PROGRAMME_USE'),
        },
    }),
    migration: groupStraightAwayMigrationContract.implement({
        authorizers: {
            migrateGroups: Require.permission('STUDY_PROGRAMME_ADMIN'),
        },
    }),
})
