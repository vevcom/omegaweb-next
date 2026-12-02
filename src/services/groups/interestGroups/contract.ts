import { interestGroupAuth } from './auth'
import { interestGroupSchemas } from './schemas'
import { groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { categorySearchContract } from '@/services/search/contract'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const updateArticleSectionImage = cmsImageAuth.updateRule(interestGroupAuth.updateArticleSection)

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
    articleSection: articleSectionContract.implement({
        implementationParams: interestGroupSchemas.params.articleSection,
        authorizers: {
            update: interestGroupAuth.updateArticleSection,
            addPart: interestGroupAuth.updateArticleSection,
            removePart: interestGroupAuth.updateArticleSection,
            cmsParagraph: interestGroupAuth.updateArticleSection,
            cmsImage: updateArticleSectionImage,
            cmsLink: interestGroupAuth.updateArticleSection,
        },
    }),
})
