import type { implementSpecialCmsImages } from './implement'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { CmsImage } from '@/prisma-generated-pn-types'

export type ExpandedCmsImage = CmsImage & {
    image: ExpandedImage | null
}

/** The read operation of a service that owns special cms images, as the SpecialCmsImage component takes it. */
export type ReadSpecialCmsImage = ReturnType<typeof implementSpecialCmsImages>['read']
