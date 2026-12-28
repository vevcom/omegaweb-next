import type { NewsArticle } from '@/prisma-generated-pn-types'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { MembershipFiltered } from '@/services/groups/types'
import type { ExpandedImage } from '@/services/images/subservice/types'

/** What the authorizer of a list hands it: whose memberships an article must be visible to. */
export type NewsFilter = { visibleTo: MembershipFiltered[] }

export type ExpandedNewsArticle = NewsArticle & { article: ExpandedArticle }

//used for read many actions
export type SimpleNewsArticle = NewsArticle & {
    coverImage: ExpandedImage | null
}
