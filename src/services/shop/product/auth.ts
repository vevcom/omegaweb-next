import { Require } from '@/auth/authorizer/Require'

export const productAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('SHOP_ADMIN'),
        readPageOfImagesInCollection: Require.permission('SHOP_ADMIN'),
    },
} as const
