import { Require } from '@/auth/authorizer/Require'

export const promoAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('FRONTPAGE_ADMIN'),
        readPageOfImagesInCollection: Require.permission('FRONTPAGE_ADMIN'),
    },
} as const
