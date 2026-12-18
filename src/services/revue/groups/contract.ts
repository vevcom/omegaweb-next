import { revueAdminUnlessPensioned, revueGroupAuth } from './auth'
import { revueGroupDataFieldSchemas, revueGroupParamsFieldSchemas } from './schemas'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { revueAdmin } from '@/services/revue/auth'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

const updateArticleSectionImage = cmsImageAuth.updateRule(revueGroupAuth.updateArticleSection)

const revueGroupId = revueGroupParamsFieldSchemas.pick({ revueGroupId: true })
const revueId = revueGroupParamsFieldSchemas.pick({ revueId: true })
const inRevue = revueGroupParamsFieldSchemas.pick({ year: true, name: true })
const groupAtOrder = revueGroupDataFieldSchemas.pick({ revueGroupId: true, order: true })

export const revueGroupContract = defineContract('revueGroups', {
    create: {
        params: revueId.partial(),
        data: z.discriminatedUnion('type', [
            revueGroupDataFieldSchemas.pick({ name: true }).extend({ type: z.literal('REVUE_SUB_GROUP') }),
            revueGroupDataFieldSchemas.pick({ name: true, committeeId: true }).extend({ type: z.literal('COMMITTEE') }),
        ]),
        authorizer: revueAdmin,
    },
    addToRevue: {
        params: revueId,
        data: groupAtOrder,
        authorizer: revueAdmin,
    },
    removeFromRevue: {
        params: revueGroupParamsFieldSchemas.pick({ revueId: true, revueGroupId: true }),
        authorizer: revueAdmin,
    },
    readManyForNewRevue: {
        authorizer: revueAdmin,
    },
    readMany: {
        authorizer: revueAdmin,
    },
    read: {
        params: revueGroupParamsFieldSchemas.pick({ name: true }),
        authorizer: revueAdmin,
    },
    readManyInRevue: {
        params: revueId,
        authorizer: Require.nothing(),
    },
    readMembersAtOrder: {
        params: revueGroupParamsFieldSchemas.pick({ revueGroupId: true, order: true }),
        authorizer: revueAdmin,
    },
    readInRevue: {
        params: inRevue,
        authorizer: Require.nothing(),
    },
    readManyOfUser: {
        params: revueGroupParamsFieldSchemas.pick({ userId: true }),
        authorizer: requireReadMembershipsOfUser('USERS_USE'),
    },
    readMemberProfilesInRevue: {
        params: inRevue,
        authorizer: Require.permission('USERS_USE'),
    },
    update: {
        params: revueGroupId,
        data: revueGroupDataFieldSchemas.pick({ name: true }),
        authorizer: revueAdminUnlessPensioned,
    },
    destroy: {
        params: revueGroupId,
        authorizer: revueAdminUnlessPensioned,
    },
    articleSection: articleSectionContract.implement({
        implementationParams: revueGroupId,
        authorizers: {
            update: revueGroupAuth.updateArticleSection,
            addPart: revueGroupAuth.updateArticleSection,
            removePart: revueGroupAuth.updateArticleSection,
            cmsParagraph: revueGroupAuth.updateArticleSection,
            cmsImage: updateArticleSectionImage,
            cmsLink: revueGroupAuth.updateArticleSection,
        },
    }),
})

export const revueGroupInternalContract = defineSubContract('revueGroupsInternal', {
    addToRevue: { params: revueId, data: groupAtOrder },
})
