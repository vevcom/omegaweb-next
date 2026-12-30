import '@ow-server-only'
import { withFallback } from '@/app/ServerPage'
import { standardImageCollectionServerCapabilities } from '@/capabilities/images/standard/serverCapabilities'
import { specialImagePanelServerCapabilities } from '@/capabilities/images/specialPanels/serverCapabilities'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

/** The special collections whose panel the session may see, an empty one with the cover of an empty album. */
export async function readSpecialCollections(): Promise<ExpandedImageCollection[]> {
    const [defaultCover, ...collections] = await Promise.all([
        withFallback(standardImageCollectionServerCapabilities.readStandardImage({
            params: { standardImage: 'DEFAULT_IMAGE_COLLECTION_COVER' },
        }), null),
        ...Object.values(specialImagePanelServerCapabilities).map(
            collection => withFallback(collection.readCollection({}), null)
        ),
    ])
    return collections
        .filter(collection => collection !== null)
        .map(collection => ({ ...collection, coverImage: collection.coverImage ?? defaultCover }))
}
