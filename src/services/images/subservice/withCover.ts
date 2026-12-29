import '@ow-server-only'
import { withProcessedFiles } from './withProcessedFiles'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import type { ExpandedImage, ExpandedImageCollection } from './types'
import type { RowOf } from '@/prisma/types'

/** Includes what {@link expandImageCollection} takes. */
export const withCover = prisma8Of(root).orm.public.ImageCollection.fragment(collections => collections
    .include('coverImage', coverImage => coverImage.with(withProcessedFiles))
    .include('images', images => images.combine({
        first: images.with(withProcessedFiles).orderBy(({ createdAt }) => createdAt.asc()).limit(1),
        count: images.count(),
    })))

/**
 * Enriches a collection into the ExpandedImageCollection shape. The cover image is resolved as the
 * collection's explicit cover, else its first image, else the provided default (dynamic
 * collections pass the DEFAULT_IMAGE_COLLECTION_COVER standard image).
 */
export function expandImageCollection(
    { images, ...collection }: RowOf<typeof withCover>,
    defaultCoverImage: ExpandedImage | null,
): ExpandedImageCollection {
    return {
        ...collection,
        coverImage: collection.coverImage ?? images.first[0] ?? defaultCoverImage,
        numberOfImages: images.count,
    }
}
