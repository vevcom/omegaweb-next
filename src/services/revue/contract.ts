import { revueAdmin, revueAuth, revueReleasedOrAdmin } from './auth'
import { revueDataFieldSchemas, revueParamsFieldSchemas } from './schemas'
import { revueGroupDataFieldSchemas } from './groups/schemas'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const revueId = revueParamsFieldSchemas.pick({ revueId: true })
const year = revueParamsFieldSchemas.pick({ year: true })

export const revueContract = defineContract('revue', {
    create: {
        data: revueDataFieldSchemas.extend({ groups: revueGroupDataFieldSchemas.shape.groupsAtOrders.optional() }),
        authorizer: revueAdmin,
    },
    readMany: {
        authorizer: Require.nothing(),
    },
    readManyWithSecrets: {
        authorizer: revueAdmin,
    },
    read: {
        params: year,
        authorizer: Require.nothing(),
    },
    readWithSecrets: {
        params: year,
        authorizer: revueReleasedOrAdmin,
    },
    readTeaserArticle: {
        params: year,
        authorizer: Require.nothing(),
    },
    update: {
        params: revueId,
        data: revueDataFieldSchemas.partial(),
        authorizer: revueAdmin,
    },
    destroy: {
        params: revueId,
        authorizer: revueAdmin,
    },
    article: articleContract.implement({
        implementationParams: revueId,
        authorizers: articleAuthorizers(revueAuth.updateArticle),
    }),
    teaserArticle: articleContract.implement({
        implementationParams: revueId,
        authorizers: articleAuthorizers(revueAuth.updateTeaserArticle),
    }),
})

export const revueInternalContract = defineSubContract('revueInternal', {
    createMissingTeaserArticle: { params: revueId },
})
