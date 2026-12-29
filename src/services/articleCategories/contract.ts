import { articleCategoryDataFieldSchemas, articleCategoryParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { visibleTo } from '@/auth/visibility/visibleTo'
import { articleByIdContract, articleContract } from '@/services/cms/articles/contract'
import { articleAuthorizers } from '@/services/cms/articles/auth'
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

/** The regular level for a list, which reads the categories these memberships may see. ARTICLE_CATEGORY_ADMIN sees all. */
const visibleCategories = Require.permission('ARTICLE_CATEGORY_ADMIN').or().filter(visibleTo)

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
        authorizer: visibleCategories,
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
        authorizers: articleAuthorizers(adminLevel),
    }),
})
