import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'

/** Includes what `ExpandedCmsImage` holds of a cms image. */
export const withLinkedImage = prisma8Of(root).orm.public.CmsImage
    .fragment(cmsImages => cmsImages.include('image', image => image.with(withProcessedFiles)))
