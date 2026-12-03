import { revueAdmin, revueAuth } from './auth'
import { revueDataFieldSchemas, revueParamsFieldSchemas, revueSchemas } from './schemas'
import { revueGroupDataFieldSchemas } from './groups/schemas'
import { articleContract } from '@/services/cms/articles/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const updateArticleImage = cmsImageAuth.updateRule(revueAuth.updateArticle)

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
        implementationParams: revueSchemas.params.article,
        authorizers: {
            update: revueAuth.updateArticle,
            addSection: revueAuth.updateArticle,
            reorderSections: revueAuth.updateArticle,
            coverImage: updateArticleImage,
            sections: {
                update: revueAuth.updateArticle,
                addPart: revueAuth.updateArticle,
                removePart: revueAuth.updateArticle,
                cmsParagraph: revueAuth.updateArticle,
                cmsImage: updateArticleImage,
                cmsLink: revueAuth.updateArticle,
            },
        },
    }),
})
