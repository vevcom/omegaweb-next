import type { newsArticleRelationsIncluder } from './constants'
import type { NewsArticle, Prisma } from '@/prisma-generated-pn-types'
import type { ExpandedImage } from '@/services/images/subservice/types'

export type ExpandedNewsArticle = Prisma.NewsArticleGetPayload<{
    include: typeof newsArticleRelationsIncluder
}>

//used for read many actions
export type SimpleNewsArticle = NewsArticle & {
    coverImage: ExpandedImage | null
}
