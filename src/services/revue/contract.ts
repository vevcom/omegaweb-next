import { revueAdmin, revueAuth } from './auth'
import { revueDataFieldSchemas, revueParamsFieldSchemas } from './schemas'
import { revueGroupDataFieldSchemas } from './groups/schemas'
import { articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const revueId = revueParamsFieldSchemas.pick({ revueId: true })

export const revueContract = defineContract('revue', {
    create: {
        data: revueDataFieldSchemas.extend({ groups: revueGroupDataFieldSchemas.shape.groupsAtOrders.optional() }),
        authorizer: revueAdmin,
    },
    readMany: {
        authorizer: Require.nothing(),
    },
    read: {
        params: revueParamsFieldSchemas.pick({ year: true }),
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
})
