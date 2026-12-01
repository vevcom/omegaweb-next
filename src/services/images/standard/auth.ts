import { Require } from '@/auth/authorizer/Require'

export const standardImageCollectionAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.nothing(),
        readPageOfImagesInCollection: Require.nothing(),
    },
} as const
