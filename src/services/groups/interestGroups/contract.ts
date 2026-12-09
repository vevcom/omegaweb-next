import { groupAdminOrInterestGroupAdminUnlessPensioned, interestGroupAuth } from './auth'
import { interestGroupDataFieldSchemas, interestGroupParamsFieldSchemas } from './schemas'
import {
    groupMemberManagementContract,
    groupMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import {
    groupNotPensioned,
    requireReadManagedGroupMembers,
    requireReadMembershipsOfUser,
} from '@/services/groups/auth'
import { categorySearchContract } from '@/services/search/contract'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const updateArticleSectionImage = cmsImageAuth.updateRule(groupAdminOrInterestGroupAdminUnlessPensioned)

const interestGroupId = interestGroupParamsFieldSchemas.pick({ id: true })

export const interestGroupContract = defineContract('interestGroups', {
    create: {
        data: interestGroupDataFieldSchemas.pick({ name: true }),
        authorizer: Require.permission('INTEREST_GROUP_ADMIN'),
    },
    read: {
        params: interestGroupId,
        authorizer: Require.permission('INTEREST_GROUP_USE'),
    },
    readMany: {
        authorizer: Require.permission('INTEREST_GROUP_USE'),
    },
    update: {
        params: interestGroupId,
        data: interestGroupDataFieldSchemas.partial().pick({ name: true }),
        authorizer: groupAdminOrInterestGroupAdminUnlessPensioned,
    },
    destroy: {
        params: interestGroupId,
        authorizer: Require.allOf(Require.permission('INTEREST_GROUP_ADMIN'), groupNotPensioned),
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: interestGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('INTEREST_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('INTEREST_GROUP_USE'),
        },
    }),
    members: groupMemberManagementContract.implement({
        authorizers: {
            addMembers: groupAdminOrInterestGroupAdminUnlessPensioned,
            removeMembers: groupAdminOrInterestGroupAdminUnlessPensioned,
            setMemberAdmin: groupAdminOrInterestGroupAdminUnlessPensioned,
            setMemberTitle: groupAdminOrInterestGroupAdminUnlessPensioned,
            destroyMembership: groupAdminOrInterestGroupAdminUnlessPensioned,
        },
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: groupAdminOrInterestGroupAdminUnlessPensioned,
            pension: Require.permission('INTEREST_GROUP_ADMIN'),
        },
    }),
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('INTEREST_GROUP_USE'),
            updateContent: Require.permission('INTEREST_GROUP_ADMIN'),
        },
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('INTEREST_GROUP_USE') }),
    articleSection: articleSectionContract.implement({
        implementationParams: interestGroupParamsFieldSchemas.pick({ interestGroupId: true }),
        authorizers: {
            update: groupAdminOrInterestGroupAdminUnlessPensioned,
            addPart: groupAdminOrInterestGroupAdminUnlessPensioned,
            removePart: groupAdminOrInterestGroupAdminUnlessPensioned,
            cmsParagraph: groupAdminOrInterestGroupAdminUnlessPensioned,
            cmsImage: updateArticleSectionImage,
            cmsLink: groupAdminOrInterestGroupAdminUnlessPensioned,
        },
    }),
})
