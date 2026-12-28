import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes what `ExpandedImage` holds of an image, for Prisma 8 as `expandedImageIncluder` is for Prisma 7. */
export const withProcessedFiles = prisma8Of(root).orm.public.Image.fragment(images => images.include('processedFiles'))
