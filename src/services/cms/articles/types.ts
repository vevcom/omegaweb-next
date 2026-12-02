import type { Prisma } from '@/prisma-generated-pn-types'
import type { articleRelationsIncluder } from './constants'

export type ExpandedArticle = Prisma.ArticleGetPayload<{
    include: typeof articleRelationsIncluder
}>
