import { Require } from '@/auth/authorizer/Require'

export const flairAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('FLAIR_ADMIN'),
        readPageOfImagesInCollection: Require.permission('FLAIR_ADMIN'),
    },
} as const
