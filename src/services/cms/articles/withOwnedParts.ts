import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withPartIds } from '@/cms/articleSections/withPartIds'

/** An article as `implementArticleOperations` asks for those of its owner. */
export const withOwnedParts = prisma8Of(root).orm.public.Article.fragment(articles => articles
    .select('id')
    .include('coverImage', coverImage => coverImage.select('id'))
    .include('articleSections', sections => sections.with(withPartIds)))
