import { revueAuth } from './auth'
import { revueSchemas } from './schemas'
import { articleContract } from '@/services/cms/articles/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const updateArticleImage = cmsImageAuth.updateRule(revueAuth.updateArticle)

export const revueContract = defineContract('revue', {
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
