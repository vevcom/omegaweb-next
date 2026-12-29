import '@ow-server-only'
import { articleCategoryContract } from './contract'
import { levelPassedBy } from '@/auth/visibility/passedBy'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { implementArticleOperations } from '@/cms/articles/implement'
import { articleOperations } from '@/cms/articles/operations'
import { withOwnedParts } from '@/cms/articles/withOwnedParts'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { implementDoubleLevelVisibilityOperations, toDoubleLevelMatrix } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { RowOf } from '@/prisma/types'

/** The newest of a category's articles, whose cover image is the cover of the category. */
const newestWithCover = prisma8Of(root).orm.public.Article.fragment(articles => articles
    .orderBy(({ createdAt }) => createdAt.desc())
    .limit(1)
    .select('id')
    .include('coverImage', coverImage => coverImage.with(withLinkedImage).select('id')))

const visibility = implementDoubleLevelVisibilityOperations(articleCategoryContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams }) => linked(
        'ArticleCategory',
        await categoriesWithLevels(prisma).where({ id: implementationParams.id }).select('id').firstOrThrow(),
    )
})

const article = implementArticleOperations(articleCategoryContract.article, {
    authorizerData: async ({ implementationParams, prisma }) => ({
        visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
            params: { id: implementationParams.articleCategoryId },
            prisma
        })
    }),
    ownedArticles: async ({ implementationParams, prisma }) => {
        const articles = await prisma8Of(prisma).orm.public.Article
            .with(withOwnedParts)
            .where({ articleCategoryId: implementationParams.articleCategoryId })
            .all()
        return articles.map(owned => linked('Article', owned))
    }
})

export const articleCategoryOperations = {
    visibility,

    create: defineOperation(articleCategoryContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const visibilityRegular = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityRegularRequirements },
            })
            const visibilityAdmin = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityAdminRequirements },
            })

            return await prisma8Of(prisma).orm.public.ArticleCategory.include('articles').create({
                name: data.name,
                description: data.description,
                visibilityRegularId: visibilityRegular.id,
                visibilityAdminId: visibilityAdmin.id,
            })
        }
    }),

    destroy: defineOperation(articleCategoryContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            // The articles cascade with the category, but their cover images would stay behind:
            // the relation is on the article. Destroying each article takes its cover with it.
            const { Article, ArticleCategory } = prisma8Of(prisma).orm.public
            const articles = await Article.where({ articleCategoryId: params.id }).select('id').all()
            await Promise.all(articles.map(({ id }) =>
                article.internal.destroy.internalCall({ params: { articleId: id }, prisma })
            ))

            const category = await orNotFound(ArticleCategory.whereUnique({ id: params.id }).deleteFirst())
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: category.visibilityAdminId },
            })
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: category.visibilityRegularId },
            })
            return category
        },
    }),

    update: defineOperation(articleCategoryContract.update, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        operation: ({ prisma, data, params }) => orNotFound(
            prisma8Of(prisma).orm.public.ArticleCategory
                .whereUnique({ id: params.id })
                .include('articles')
                .updateFirst(data)
        )
    }),

    addArticleToCategory: defineOperation(articleCategoryContract.addArticleToCategory, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const createdArticle = await article.internal.create.internalCall({ data: {}, prisma })
            const { Article, ArticleCategory } = prisma8Of(prisma).orm.public
            const { name } = await ArticleCategory.whereUnique({ id: params.id }).select('name').firstOrThrow()
            // Not `connect`, which leaves the `updatedAt` of the article as it was.
            await orNotFound(Article.whereUnique({ id: createdArticle.id }).select('id').updateFirst({
                articleCategoryId: params.id,
                articleCategoryName: name,
            }))
            return createdArticle
        }
    }),

    removeArticleFromCategory: articleOperations.destroy.implement(articleCategoryContract.removeArticleFromCategory, {
        authorizerData: async ({ implementationParams, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
                params: { id: implementationParams.articleCategoryId },
                prisma
            })
        }),
        ownershipCheck: async ({ prisma, params, implementationParams }) =>
            await categoryIdOfArticle(prisma, params.articleId) === implementationParams.articleCategoryId,
    }),

    article,
    readAll: defineOperation(articleCategoryContract.readAll, {
        read: true,
        operation: async ({ prisma }, filter) => {
            const categories = await prisma8Of(prisma).orm.public.ArticleCategory
                .with(visible => filter && visible.where(levelPassedBy(filter.visibleTo, 'REGULAR')))
                .include('articles', articles => articles.with(newestWithCover))
                .orderBy(({ createdAt }) => createdAt.desc())
                .all()
            return categories.map(({ articles, ...category }) => ({ ...category, coverImage: coverOf(articles) }))
        }
    }),

    /**
     * Returns the category with both of its visibility levels, so the pages under it can decide which
     * editing controls to show.
     */
    read: defineOperation(articleCategoryContract.read, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await readDoubleLevelMatrixByName(prisma, params.name)
        }),
        operation: async ({ prisma, params }) => {
            const found = await categoriesWithLevels(prisma)
                .where({ name: params.name })
                .include('articles', articles => articles.combine({
                    all: articles.orderBy(({ createdAt }) => createdAt.desc()),
                    newest: articles.with(newestWithCover),
                }))
                .first()
            if (!found) throw new ServiceError('NOT FOUND', `Fant ikke kategorien ${params.name}`)
            const { visibilityRegular, visibilityAdmin, articles, ...category } = linked('ArticleCategory', found)
            return {
                ...category,
                articles: articles.all,
                coverImage: coverOf(articles.newest),
                visibility: toDoubleLevelMatrix({ visibilityRegular, visibilityAdmin }),
            }
        }
    }),

    readArticleInCategory: articleOperations.read.implement(articleCategoryContract.readArticleInCategory, {
        authorizerData: async ({ implementationParams, prisma }) => ({
            visibility: await readDoubleLevelMatrixByName(prisma, implementationParams.articleCategoryName)
        }),
        ownershipCheck: async ({ prisma, params, implementationParams }) => {
            const articleCategoryId = await categoryIdOfArticle(prisma, params.articleId)
            const category = await prisma8Of(prisma).orm.public.ArticleCategory
                .where({ name: implementationParams.articleCategoryName })
                .select('id')
                .firstOrThrow()
            return articleCategoryId === category.id
        },
    }),
} as const

/** The id of the category an article is in, or null. A missing article is NOT FOUND. */
async function categoryIdOfArticle(prisma: PrismaPossibleTransaction<false>, articleId: number) {
    const found = await prisma8Of(prisma).orm.public.Article
        .whereUnique({ id: articleId })
        .select('articleCategoryId')
        .first()
    if (!found) throw new ServiceError('NOT FOUND', 'Artikkel ikke funnet.')
    return found.articleCategoryId
}

function categoriesWithLevels(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.ArticleCategory
        .include('visibilityRegular', regularLevel => regularLevel.with(withRequirements))
        .include('visibilityAdmin', adminLevel => adminLevel.with(withRequirements))
}

/** The pages address a category by its name, the operations that change it by its id. */
async function readDoubleLevelMatrixByName(prisma: PrismaPossibleTransaction<false>, name: string) {
    const category = await categoriesWithLevels(prisma).where({ name }).select('id').firstOrThrow()
    return toDoubleLevelMatrix(linked('ArticleCategory', category))
}

function coverOf([newest]: RowOf<typeof newestWithCover>[]) {
    return newest ? linked('Article', newest).coverImage.image : null
}
