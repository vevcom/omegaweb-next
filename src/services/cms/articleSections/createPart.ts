import '@ow-server-only'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import type { ArticleSectionPart } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/**
 * Creates an empty part of each kind through its own service.
 * Run it on the transaction that writes the section, so a failure leaves no part behind.
 */
export const createArticleSectionPart = {
    cmsImage: prisma => cmsImageOperations.create.internalCall({ data: {}, prisma }),
    cmsParagraph: prisma => cmsParagraphOperations.create.internalCall({ data: {}, prisma }),
    cmsLink: prisma => cmsLinkOperations.create.internalCall({ data: { text: 'Lenke', url: './' }, prisma }),
} as const satisfies Record<ArticleSectionPart, (prisma: PrismaPossibleTransaction<false>) => Promise<{ id: number }>>

/** Puts a part in an article section. */
export const putPartInArticleSection = {
    cmsImage: (prisma, id, articleSectionId) => orNotFound(
        prisma8Of(prisma).orm.public.CmsImage.whereUnique({ id }).select('id').updateFirst({ articleSectionId })
    ),
    cmsParagraph: (prisma, id, articleSectionId) => orNotFound(
        prisma8Of(prisma).orm.public.CmsParagraph.whereUnique({ id }).select('id').updateFirst({ articleSectionId })
    ),
    cmsLink: (prisma, id, articleSectionId) => orNotFound(
        prisma8Of(prisma).orm.public.CmsLink.whereUnique({ id }).select('id').updateFirst({ articleSectionId })
    ),
} as const satisfies Record<
    ArticleSectionPart,
    (prisma: PrismaPossibleTransaction<false>, id: number, articleSectionId: number) => Promise<{ id: number }>
>
