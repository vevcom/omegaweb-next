import type { imageCollectionIdOrNameSchema } from './schemas'
import type { z } from 'zod'

/** The where of a collection given by id or by name, both of which are unique. */
export function uniqueCollectionWhere(params: z.infer<typeof imageCollectionIdOrNameSchema>) {
    return 'collectionId' in params ? { id: params.collectionId } : { name: params.collectionName }
}
