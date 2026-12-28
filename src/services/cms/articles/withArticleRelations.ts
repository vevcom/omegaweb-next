import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withLinkedImage } from '@/cms/images/withLinkedImage'

/** Includes what `ExpandedArticle` holds, for Prisma 8 as `articleRelationsIncluder` is for Prisma 7. */
export const withArticleRelations = prisma8Of(root).orm.public.Article.fragment(articles => articles
    .include('coverImage', coverImage => coverImage.with(withLinkedImage))
    .include('articleSections', sections => sections
        .include('cmsImage', cmsImage => cmsImage.with(withLinkedImage))
        .include('cmsParagraph')
        .include('cmsLink')))
