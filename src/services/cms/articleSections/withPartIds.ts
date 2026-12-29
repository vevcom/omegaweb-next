import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes what `implementArticleSectionOperations` asks of a section its owner owns. */
export const withPartIds = prisma8Of(root).orm.public.ArticleSection.fragment(sections => sections
    .select('id', 'name')
    .include('cmsImage', cmsImage => cmsImage.select('id'))
    .include('cmsParagraph', cmsParagraph => cmsParagraph.select('id'))
    .include('cmsLink', cmsLink => cmsLink.select('id')))
