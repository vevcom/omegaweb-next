import { Require } from '@/auth/authorizer/Require'

export const careersTeamPersonAuth = {
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('IMAGE_ADMIN'),
        readPageOfImagesInCollection: Require.permission('IMAGE_ADMIN'),
    },
} as const
