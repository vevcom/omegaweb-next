import '@ow-server-only'
import { withFallback } from '@/app/ServerPage'
import { specialImagePanelOperations } from '@/services/images/specialPanels/operations'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

/** The special collections whose panel the session may see, read in the service context of a render. */
export async function readSpecialCollections(): Promise<ExpandedImageCollection[]> {
    const collections = await Promise.all(Object.values(specialImagePanelOperations).map(
        collection => withFallback(collection.readCollection({}), null)
    ))
    return collections.filter(collection => collection !== null)
}
