import type { articleSectionsRelationsIncluder } from './constants'
import type { articleSectionDataFieldSchemas } from './schemas'
import type { z } from 'zod'
import type { Prisma } from '@/prisma-generated-pn-types'

export type ArticleSectionPart = z.input<typeof articleSectionDataFieldSchemas>['part']

export type ExpandedArticleSection = Prisma.ArticleSectionGetPayload<{
    include: typeof articleSectionsRelationsIncluder
}>
