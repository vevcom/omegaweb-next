import type { NewsArticle } from '@/prisma-generated-pn-types'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { ExpandedImage } from '@/services/images/subservice/types'

export type ExpandedNewsArticle = NewsArticle & { article: ExpandedArticle }

//used for read many actions
export type SimpleNewsArticle = NewsArticle & {
    coverImage: ExpandedImage | null
}
