import { articleCategoryDataFieldSchemas, articleCategoryParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { articleByIdContract, articleContract } from '@/services/cms/articles/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

/**
 * An article category's admin level decides who may edit, add and remove its articles and change the
 * category itself, its regular level who may see the category and read its articles.
 * ARTICLE_CATEGORY_ADMIN bypasses both levels for every category, and is the only way to create or
 * destroy one - destroying takes every article in it along.
 * Both levels still need `{ visibility: DoubleLevelVisibilityMatrix }` supplied via `.data()`.
 */
const regularLevel = Require.permission('ARTICLE_CATEGORY_ADMIN').or().levelOfDoubleVisibility({ level: 'REGULAR' })
const adminLevel = Require.permission('ARTICLE_CATEGORY_ADMIN').or().levelOfDoubleVisibility({ level: 'ADMIN' })
const updateArticleImage = cmsImageAuth.updateRule(adminLevel)

const categoryId = articleCategoryParamsFieldSchemas.pick({ id: true })
const articleCategoryId = articleCategoryParamsFieldSchemas.pick({ articleCategoryId: true })

export const articleCategoryContract = defineContract('articleCategories', {
    create: {
        data: articleCategoryDataFieldSchemas.pick({
            name: true,
            description: true,
            visibilityAdminRequirements: true,
            visibilityRegularRequirements: true,
        }),
        authorizer: Require.permission('ARTICLE_CATEGORY_ADMIN'),
    },
    destroy: {
        params: categoryId,
        authorizer: Require.permission('ARTICLE_CATEGORY_ADMIN'),
    },
    update: {
        params: categoryId,
        data: articleCategoryDataFieldSchemas.pick({ name: true, description: true }).partial(),
        authorizer: adminLevel,
    },
    addArticleToCategory: {
        params: categoryId,
        authorizer: adminLevel,
    },
    removeArticleFromCategory: articleByIdContract.destroy.implement({
        implementationParams: articleCategoryId,
        authorizer: adminLevel,
    }),
    readAll: {
        authorizer: Require.doubleLevelFilter({ level: 'REGULAR', bypassPermission: 'ARTICLE_CATEGORY_ADMIN' }),
    },
    read: {
        params: articleCategoryParamsFieldSchemas.pick({ name: true }),
        authorizer: regularLevel,
    },
    readArticleInCategory: articleByIdContract.read.implement({
        implementationParams: articleCategoryParamsFieldSchemas.pick({ articleCategoryName: true }),
        authorizer: regularLevel,
    }),
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: categoryId,
        authorizers: {
            readDoubleLevelMatrix: regularLevel,
            updateRegularLevel: adminLevel,
            updateAdminLevel: adminLevel,
        },
    }),
    article: articleContract.implement({
        implementationParams: articleCategoryId,
        authorizers: {
            update: adminLevel,
            addSection: adminLevel,
            reorderSections: adminLevel,
            coverImage: updateArticleImage,
        },
    }),
    articleSections: articleSectionContract.implement({
        implementationParams: articleCategoryId,
        authorizers: {
            update: adminLevel,
            addPart: adminLevel,
            removePart: adminLevel,
            cmsParagraph: adminLevel,
            cmsImage: updateArticleImage,
            cmsLink: adminLevel,
        },
    }),
})
