import { interestGroupAuth } from './auth'
import { groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { categorySearchContract } from '@/services/search/contract'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineContract } from '@/services/serviceContract'

export const interestGroupContract = defineContract('interestGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: interestGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('INTEREST_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('INTEREST_GROUP_USE'),
        },
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: interestGroupAuth.migrateGroup,
            pension: interestGroupAuth.pension,
        },
    }),
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('INTEREST_GROUP_USE'),
            updateContent: Require.permission('INTEREST_GROUP_ADMIN'),
        },
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('INTEREST_GROUP_USE') }),
})
