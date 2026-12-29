import '@ow-server-only'
import { newsContract } from './contract'
import { defaultNewsArticleOldCutoff } from './constants'
import { newNewsArticleNotificationChannel } from './newNewsArticleNotificationChannel'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { levelPassedBy } from '@/auth/visibility/passedBy'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { withRequirements } from '@/services/visibility/withRequirements'
import { withArticleRelations } from '@/cms/articles/withArticleRelations'
import { implementArticleOperations } from '@/cms/articles/implement'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { implementSearchOperation } from '@/services/search/implement'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { ExpandedNewsArticle } from './types'
import type { VisibleTo } from '@/auth/visibility/visibleTo'
import type { SearchFindArgs } from '@/services/search/implement'
import type { RowOf } from '@/prisma/types'

const visibility = implementDoubleLevelVisibilityOperations(newsContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams }) => {
        const news = await prisma8Of(prisma).orm.public.NewsArticle
            .whereUnique({ id: implementationParams.id })
            .select('id')
            .include('visibilityRegular', regularLevel => regularLevel.with(withRequirements))
            .include('visibilityAdmin', adminLevel => adminLevel.with(withRequirements))
            .firstOrThrow()
        const { visibilityRegular, visibilityAdmin } = linked('NewsArticle', news)
        return { regularLevel: visibilityRegular, adminLevel: visibilityAdmin }
    }
})

const article = implementArticleOperations(newsContract.article, {
    authorizerData: async ({ implementationParams, prisma }) => ({
        visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
            params: { id: implementationParams.newsId },
            prisma
        })
    }),
    ownedArticles: async ({ implementationParams, prisma }) => {
        const news = await prisma8Of(prisma).orm.public.NewsArticle
            .whereUnique({ id: implementationParams.newsId })
            .select('id')
            .include('article', owned => owned
                .select('id')
                .include('coverImage', coverImage => coverImage.select('id'))
                .include('articleSections', sections => sections
                    .select('id', 'name')
                    .include('cmsImage', cmsImage => cmsImage.select('id'))
                    .include('cmsParagraph', cmsParagraph => cmsParagraph.select('id'))
                    .include('cmsLink', cmsLink => cmsLink.select('id'))))
            .firstOrThrow()
        return [linked('NewsArticle', news).article]
    }
})

export const newsOperations = {
    visibility,
    create: defineOperation(newsContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }): Promise<ExpandedNewsArticle> => {
            const { name, description, endDateTime } = data

            const backupEndDateTime = new Date(Date.now() + defaultNewsArticleOldCutoff * 24 * 60 * 60 * 1000)

            const createdArticle = await article.internal.create.internalCall({ prisma, data: { name } })
            const visibilityRegular = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityRegularRequirements },
            })
            const visibilityAdmin = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityAdminRequirements },
            })

            const news = await prisma8Of(prisma).orm.public.NewsArticle.create({
                description,
                endDateTime: endDateTime ?? backupEndDateTime,
                articleId: createdArticle.id,
                articleName: createdArticle.name,
                visibilityRegularId: visibilityRegular.id,
                visibilityAdminId: visibilityAdmin.id,
            })
            return { ...news, article: createdArticle }
        }
    }),
    destroy: defineOperation(newsContract.destroy, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            // The news row goes first: it restricts the deletion of its article and visibilities.
            const news = await orNotFound(
                prisma8Of(prisma).orm.public.NewsArticle.whereUnique({ id: params.id }).deleteFirst()
            )
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: news.visibilityAdminId },
            })
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: news.visibilityRegularId },
            })
            await article.internal.destroy.internalCall({
                prisma,
                params: { articleId: news.articleId },
            })
        }
    }),
    readCurrent: defineOperation(newsContract.readCurrent, {
        read: true,
        operation: async ({ prisma }, filter) => {
            const news = await newestNews(prisma, filter)
                .where(({ endDateTime }) => endDateTime.gte(new Date()))
                .all()
            return news.map(simpleNewsArticle)
        }
    }),
    readOldPage: defineOperation(newsContract.readOldPage, {
        read: true,
        operation: async ({ prisma, params: { paging: { page: { cursor, pageSize } } } }, filter) => {
            const news = await newestNews(prisma, filter)
                .where(({ endDateTime }) => endDateTime.lt(new Date()))
                // `cursor` takes no field of a relation, which the list is sorted by.
                .with(old => cursor && old.where(({ article: articleOfNews, id }) => or(
                    articleOfNews.some(({ createdAt }) => createdAt.lt(cursor.articleCreatedAt)),
                    and(articleOfNews.some({ createdAt: cursor.articleCreatedAt }), id.lt(cursor.id)),
                )))
                .limit(pageSize)
                .all()
            return news.map(simpleNewsArticle)
        }
    }),
    search: implementSearchOperation(newsContract.search, {
        find: async ({ prisma, query, take, prismaWhereFilter }: SearchFindArgs<VisibleTo>) => {
            const news = await newestNews(prisma, prismaWhereFilter)
                .where(({ articleName }) => articleName.ilike(`%${query}%`))
                .with(found => take !== undefined && found.limit(take))
                .all()
            return news.map(simpleNewsArticle)
        },
        toSearchResult: news => ({
            key: `news-${news.id}`,
            href: omegaLinks.news({ articleName: news.article.name, id: news.id }),
            label: news.article.name,
            sublabel: news.published ? undefined : 'Utkast',
            image: news.coverImage,
        }),
    }),
    read: defineOperation(newsContract.read, {
        read: true,
        authorizerData: async ({ params, prisma }) => {
            const { published } = await prisma8Of(prisma).orm.public.NewsArticle
                .whereUnique({ id: params.id })
                .select('published')
                .firstOrThrow()
            return {
                published,
                visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
            }
        },
        operation: async ({ prisma, params }): Promise<ExpandedNewsArticle> => {
            const news = await prisma8Of(prisma).orm.public.NewsArticle
                .whereUnique({ id: params.id })
                .include('article', articleOfNews => articleOfNews.with(withArticleRelations))
                .firstOrThrow()
            return linked('NewsArticle', news)
        }
    }),
    update: defineOperation(newsContract.update, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data: { name, description, endDateTime } }) => {
            const { NewsArticle, Article } = prisma8Of(prisma).orm.public
            const news = await orNotFound(
                NewsArticle.whereUnique({ id: params.id }).updateFirst({ description, endDateTime })
            )
            if (name === undefined) return news

            // The foreign key gives the news its article's new name.
            await orNotFound(Article.whereUnique({ id: news.articleId }).select('id').updateFirst({ name }))
            return { ...news, articleName: name }
        }
    }),
    /**
     * Publishes an article, or takes it back to being a draft. Which of the two levels the read
     * authorizer demands follows from this flag, so retracting an article makes it visible only to
     * those who can administrate it again.
     */
    setPublished: defineOperation(newsContract.setPublished, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params, prisma })
        }),
        operation: async ({ prisma, params, data }) => {
            const previous = await prisma8Of(prisma).orm.public.NewsArticle
                .whereUnique({ id: params.id })
                .select('published')
                .firstOrThrow()
            const news = simpleNewsArticle(await orNotFound(
                newsWithCover(prisma).whereUnique({ id: params.id }).updateFirst({ published: data.published })
            ))

            if (data.published && !previous.published) {
                await newNewsArticleNotificationChannel.internal.createNotification.internalCall({
                    data: {
                        title: `Ny nyhetsartikkel: ${news.article.name}`,
                        message: `${news.description ? `${news.description}\n` : ''}Les hele saken på Omegaveven.`,
                        url: omegaLinks.news(news),
                        audience: { visibilityId: news.visibilityRegularId },
                    },
                })
            }

            return news
        }
    }),
    article,
} as const

function newsWithCover(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.NewsArticle
        .include('article', articleOfNews => articleOfNews
            .include('coverImage', coverImage => coverImage.with(withLinkedImage)))
}

/** The news the filter lets through, newest first: the published at the regular level, the drafts at the admin level. */
function newestNews(prisma: PrismaPossibleTransaction<false>, filter: VisibleTo | undefined) {
    return newsWithCover(prisma)
        .with(news => filter && news.where(row => or(
            and(row.published.eq(true), levelPassedBy(filter.visibleTo, 'REGULAR')(row)),
            and(row.published.eq(false), levelPassedBy(filter.visibleTo, 'ADMIN')(row)),
        )))
        .orderBy([news => news.article.createdAt.desc(), news => news.id.desc()])
}

/** Lifts the cover image out of the article, the shape the news lists and cards are built on. */
function simpleNewsArticle(row: RowOf<typeof newsWithCover>) {
    const news = linked('NewsArticle', row)
    return { ...news, coverImage: news.article.coverImage.image }
}
