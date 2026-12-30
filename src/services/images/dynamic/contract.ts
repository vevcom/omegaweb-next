import { adminLevel, dynamicImageAuth, regularLevel } from './auth'
import { dynamicImageDataFieldSchemas, dynamicImageParamsFieldSchemas } from './schemas'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { imageCollectionContract } from '@/services/images/subservice/contract'
import { imageCollectionIdOrNameSchema, uploadedImagesSchema } from '@/services/images/subservice/schemas'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'
import { Require } from '@/auth/authorizer/Require'
import { doubleLevelVisibilityFilter } from '@/auth/visibility/visibilityFilter'
import type { DoubleLevelVisibilityFilter } from '@/auth/visibility/visibilityFilter'

export const dynamicImageContract = defineContract('dynamicImages', {
    readCollection: {
        params: imageCollectionIdOrNameSchema,
        authorizer: regularLevel,
    },
    readCollectionPage: {
        params: readPageInputSchemaObject(
            dynamicImageParamsFieldSchemas.pick({ createdAt: true, name: true }),
            dynamicImageParamsFieldSchemas.pick({ showOnlyCollectionsSessionAdministrates: true }),
        ),
        authorizer: Require.permission('IMAGE_ADMIN').or()
            .filter<DoubleLevelVisibilityFilter, { onlyAdministrated: boolean }>(({ session, onlyAdministrated }) =>
                doubleLevelVisibilityFilter(session.memberships, onlyAdministrated ? 'ADMIN' : 'REGULAR')),
    },
    createCollection: {
        data: dynamicImageDataFieldSchemas.pick({
            collectionName: true,
            collectionDescription: true,
            visibilityAdminRequirements: true,
        }),
        authorizer: Require.permission('IMAGE_ADMIN').or().permission('IMAGE_CREATE'),
    },
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: dynamicImageParamsFieldSchemas.pick({ collectionId: true }),
        authorizers: {
            readDoubleLevelMatrix: regularLevel,
            updateRegularLevel: adminLevel,
            updateAdminLevel: adminLevel,
        },
    }),
    imageCollection: {
        ...imageCollectionContract.implement({ authorizers: dynamicImageAuth.imageCollection }),
        uploadImage: imageCollectionContract.uploadImage.implement({
            authorizer: dynamicImageAuth.imageCollection.uploadImage,
            retryGuard: true,
            result: uploadedImagesSchema,
        }),
        uploadManyImages: imageCollectionContract.uploadManyImages.implement({
            authorizer: dynamicImageAuth.imageCollection.uploadManyImages,
            retryGuard: true,
            result: uploadedImagesSchema,
        }),
    },
})
