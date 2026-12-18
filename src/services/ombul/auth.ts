import { Require } from '@/auth/authorizer/Require'

export const ombulAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('OMBUL_ADMIN'),
        readPageOfImagesInCollection: Require.permission('OMBUL_ADMIN'),
    },
} as const
