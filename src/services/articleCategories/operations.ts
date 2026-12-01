import '@ow-server-only'
import { articleCategoryContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { implementArticleOperations } from '@/cms/articles/implement'
import { articleOperations } from '@/cms/articles/operations'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/** The cover of a category is the cover image of its newest article. */
const coverImageSelection = {
    coverImage: {
        select: { image: { include: expandedImageIncluder } },
    },
} as const

const visibility = implementDoubleLevelVisibilityOperations(articleCategoryContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams, include }) => {
        const category = await prisma.articleCategory.findUniqueOrThrow({
            where: { id: implementationParams.id },
            include: {
                visibilityRegular: { include },
                visibilityAdmin: { include }
            }
        })
        return {
            regularLevel: category.visibilityRegular,
            adminLevel: category.visibilityAdmin
        }
    }
})

/**
 * The pages address a category by its name, the operations that change it by its id.
 */
async function readDoubleLevelMatrixByName(prisma: PrismaPossibleTransaction<false>, name: string) {
    const { id } = await prisma.articleCategory.findUniqueOrThrow({
        where: { name },
        select: { id: true }
    })
    return visibility.internal.readDoubleLevelMatrix.internalCall({ params: { id }, prisma })
}

const article = implementArticleOperations(articleCategoryContract, {
    maxNameLength: 30,
    ruleData: async ({ implementationParams, prisma }) => ({
        visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
            params: { id: implementationParams.articleCategoryId },
            prisma
        })
    }),
    ownedArticles: ({ implementationParams, prisma }) => prisma.article.findMany({
        where: {
            articleCategoryId: implementationParams.articleCategoryId
        },
        include: {
            coverImage: true,
            articleSections: {
                include: {
                    cmsImage: true,
                    cmsLink: true,
                    cmsParagraph: true
                }
            }
        }
    })
})

export const articleCategoryOperations = {
    visibility,

    create: defineOperation(articleCategoryContract.create, {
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

            return await prisma.articleCategory.create({
                data: {
                    name: data.name,
                    description: data.description,
                    visibilityRegular: {
                        connect: {
                            id: visibilityRegular.id
                        }
                    },
                    visibilityAdmin: {
                        connect: {
                            id: visibilityAdmin.id
                        }
                    },
                },
                include: {
                    articles: true
                },
            })
        }
    }),

    destroy: defineOperation(articleCategoryContract.destroy, {
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            // The articles cascade with the category, but their cover images would stay behind:
            // the relation is on the article. Destroying each article takes its cover with it.
            const articles = await prisma.article.findMany({
                where: { articleCategoryId: params.id },
                select: { id: true },
            })
            await Promise.all(articles.map(({ id }) =>
                article.internal.destroy.internalCall({ params: { articleId: id }, prisma })
            ))

            const category = await prisma.articleCategory.delete({ where: { id: params.id } })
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
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        operation: ({ prisma, data, params }) =>
            prisma.articleCategory.update({
                where: {
                    id: params.id
                },
                data,
                include: {
                    articles: true
                }
            })
    }),

    addArticleToCategory: defineOperation(articleCategoryContract.addArticleToCategory, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const createdArticle = await article.internal.create.internalCall({ data: {}, prisma })
            await prisma.articleCategory.update({
                where: {
                    id: params.id
                },
                data: {
                    articles: {
                        connect: {
                            id: createdArticle.id
                        }
                    }
                }
            })
            return createdArticle
        }
    }),

    removeArticleFromCategory: defineOperation(articleCategoryContract.removeArticleFromCategory, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
                params: { id: params.articleCategoryId },
                prisma
            })
        }),
        operation: async ({ prisma, params }) => {
            await refuseArticleOfAnotherCategory(prisma, params.articleId, params.articleCategoryId)
            await article.internal.destroy.internalCall({ params: { articleId: params.articleId }, prisma })
        }
    }),

    article,
    readAll: defineOperation(articleCategoryContract.readAll, {
        operation: async ({ prisma }, prismaWhereFilter) => {
            const categories = await prisma.articleCategory.findMany({
                where: prismaWhereFilter,
                include: {
                    articles: {
                        take: 1,
                        orderBy: { createdAt: 'desc' },
                        select: coverImageSelection,
                    },
                },
                orderBy: {
                    createdAt: 'desc'
                }
            })
            return categories.map(({ articles, ...category }) => ({
                ...category,
                coverImage: articles[0]?.coverImage.image ?? null,
            }))
        }
    }),

    /**
     * Returns the category with both of its visibility levels, so the pages under it can decide which
     * editing controls to show.
     */
    read: defineOperation(articleCategoryContract.read, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await readDoubleLevelMatrixByName(prisma, params.name)
        }),
        operation: async ({ prisma, params }) => {
            const category = await prisma.articleCategory.findUnique({
                where: {
                    name: params.name
                },
                include: {
                    articles: {
                        orderBy: {
                            createdAt: 'desc'
                        }
                    }
                },
            })
            if (!category) throw new ServiceError('NOT FOUND', `Fant ikke kategorien ${params.name}`)
            const newestArticle = category.articles[0]
            const coverImage = newestArticle ? await prisma.cmsImage.findUniqueOrThrow({
                where: { id: newestArticle.coverImageId },
                select: coverImageSelection.coverImage.select,
            }).then(cover => cover.image) : null
            return {
                ...category,
                coverImage,
                visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
                    params: { id: category.id },
                    prisma,
                }),
            }
        }
    }),

    readArticleInCategory: defineOperation(articleCategoryContract.readArticleInCategory, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await readDoubleLevelMatrixByName(prisma, params.articleCategoryName)
        }),
        operation: async ({ prisma, params }) => {
            const category = await prisma.articleCategory.findUniqueOrThrow({
                where: { name: params.articleCategoryName },
                select: { id: true },
            })
            await refuseArticleOfAnotherCategory(prisma, params.articleId, category.id)
            return articleOperations.read.internalCall({ params: { articleId: params.articleId }, prisma })
        }
    })
} as const

/** Refuses an article that is missing or in another category than the one it is reached through. */
async function refuseArticleOfAnotherCategory(
    prisma: PrismaPossibleTransaction<false>,
    articleId: number,
    articleCategoryId: number,
) {
    const found = await prisma.article.findUnique({
        where: { id: articleId },
        select: { articleCategoryId: true },
    })
    if (!found) throw new ServiceError('NOT FOUND', 'Artikkel ikke funnet.')
    if (found.articleCategoryId !== articleCategoryId) {
        throw new ServiceError('DISSALLOWED', 'This resource cannot be accessed through this implementation '
            + 'as the resource implementing this resource does not own it.')
    }
}
