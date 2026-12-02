import { articleCategoryAuth } from './auth'
import { articleCategorySchemas } from './schemas'
import { articleContract } from '@/services/cms/articles/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

const { updateArticle } = articleCategoryAuth
const updateArticleImage = cmsImageAuth.updateRule(updateArticle)

export const articleCategoryContract = defineContract('articleCategories', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: articleCategorySchemas.params.visibility,
        authorizers: {
            readDoubleLevelMatrix: articleCategoryAuth.readDoubleLevelMatrix,
            updateRegularLevel: articleCategoryAuth.updateRegularLevel,
            updateAdminLevel: articleCategoryAuth.updateAdminLevel,
        },
    }),
    article: articleContract.implement({
        implementationParams: articleCategorySchemas.params.article,
        authorizers: {
            update: updateArticle,
            addSection: updateArticle,
            reorderSections: updateArticle,
            coverImage: updateArticleImage,
        },
    }),
    articleSections: articleSectionContract.implement({
        implementationParams: articleCategorySchemas.params.article,
        authorizers: {
            update: updateArticle,
            addPart: updateArticle,
            removePart: updateArticle,
            cmsParagraph: updateArticle,
            cmsImage: updateArticleImage,
            cmsLink: updateArticle,
        },
    }),
})
