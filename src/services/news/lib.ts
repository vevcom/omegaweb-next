import type { simpleNewsArticleRelationsIncluder } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export const newsLib = {
    withCoverImage,
} as const

/** Lifts the cover image out of the article, the shape the news lists and cards are built on. */
function withCoverImage<News extends Prisma.NewsArticleGetPayload<{ include: typeof simpleNewsArticleRelationsIncluder }>>(
    news: News
) {
    return {
        ...news,
        coverImage: news.article.coverImage.image
    }
}
