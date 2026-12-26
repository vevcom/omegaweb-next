import '@ow-server-only'
import { withFallback } from '@/app/ServerPage'
import { specialImagePanelServerCapabilities } from '@/capabilities/images/specialPanels/serverCapabilities'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

/** The special collections whose panel the session may see. */
export async function readSpecialCollections(): Promise<ExpandedImageCollection[]> {
    const collections = await Promise.all(Object.values(specialImagePanelServerCapabilities).map(
        collection => withFallback(collection.readCollection({}), null)
    ))
    return collections.filter(collection => collection !== null)
}
