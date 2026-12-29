import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withLinkedImage } from '@/cms/images/withLinkedImage'

/** Includes what `ExpandedArticleSection` holds, for Prisma 8 as `articleSectionsRelationsIncluder` is for Prisma 7. */
export const withSectionRelations = prisma8Of(root).orm.public.ArticleSection.fragment(sections => sections
    .include('cmsImage', cmsImage => cmsImage.with(withLinkedImage))
    .include('cmsParagraph')
    .include('cmsLink'))
