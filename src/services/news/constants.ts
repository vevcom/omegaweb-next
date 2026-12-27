import { articleRelationsIncluder } from '@/cms/articles/constants'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Prisma } from '@/prisma-generated-pn-types'

export const defaultNewsArticleOldCutoff = 7 // by default a newsarticle is considered old after 7 days

export const newsArticleRelationsIncluder = {
    article: {
        include: articleRelationsIncluder
    }
} as const satisfies Prisma.NewsArticleInclude

export const simpleNewsArticleRelationsIncluder = {
    article: {
        include: {
            coverImage: {
                include: {
                    image: { include: expandedImageIncluder }
                }
            }
        }
    }
} as const satisfies Prisma.NewsArticleInclude

export const newsArticleOrdering = {
    article: {
        createdAt: 'desc',
    },
} as const satisfies Prisma.NewsArticleOrderByWithRelationInput

export const oldNewsPageOrder: SortKeys<
    { articleCreatedAt: Date, id: number },
    Prisma.NewsArticleWhereInput,
    Prisma.NewsArticleOrderByWithRelationInput
> = [
    { cursor: 'articleCreatedAt', direction: 'desc', column: <At>(createdAt: At) => ({ article: { createdAt } }) },
    { cursor: 'id', direction: 'desc', column: <At>(id: At) => ({ id }) },
]
