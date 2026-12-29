import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withLinkedImage } from '@/cms/images/withLinkedImage'

export const withImage = prisma8Of(root).orm.public.Product
    .fragment(products => products.include('image', image => image.with(withLinkedImage)))
