import '@ow-server-only'
import { dynamicImageAuth } from './auth'
import { dynamicImageContract } from './contract'
import { dynamicImageSchemas } from './schemas'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { imageOperations } from '@/services/images/subservice/operations'
import { expandImageCollection, uniqueCollectionWhere } from '@/services/images/subservice/collections'
import { allowedExtensions, expandedImageCollectionIncluder } from '@/services/images/subservice/constants'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { cursorPagingSelection } from '@/lib/paging/cursorPagingSelection'
import type { imageCollectionIdOrNameSchema } from '@/services/images/subservice/schemas'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

async function readDefaultCollectionCover() {
    return standardImageCollectionOperations.readStandardImage({
        params: { standardImage: 'DEFAULT_IMAGE_COLLECTION_COVER' }
    })
}

const visibility = implementDoubleLevelVisibilityOperations(dynamicImageContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams, include }) => {
        const collection = await prisma.imageCollection.findFirstOrThrow({
            where: whereConditionWithOwnershipCheck(implementationParams),
            include: {
                visibilityRegular: {
                    include
                },
                visibilityAdmin: {
                    include
                }
            }
        })
        return {
            regularLevel: collection.visibilityRegular,
            adminLevel: collection.visibilityAdmin
        }
    }
})

const readCollection = defineOperation({
    paramsSchema: dynamicImageSchemas.params.readCollection,
    authorizer: async ({ params, prisma }) => dynamicImageAuth.readCollection.data({
        visibility: await readDoubleLevelMatrixOfCollection({ params, prisma })
    }),
    operation: async ({ prisma, params }) => {
        const collection = await prisma.imageCollection.findFirstOrThrow({
            where: whereConditionWithOwnershipCheck(params),
            include: expandedImageCollectionIncluder,
        })
        return expandImageCollection(collection, await readDefaultCollectionCover())
    }
})

const readCollectionPage = defineOperation({
    paramsSchema: dynamicImageSchemas.params.readCollectionPage,
    authorizer: ({ params }) => dynamicImageAuth.readCollectionPage.data({
        onlyAdministrated: params.paging.details.showOnlyCollectionsSessionAdministrates,
    }),
    operation: async ({ prisma, params }, prismaWhereFilter) => {
        const collections = await prisma.imageCollection.findMany({
            ...cursorPagingSelection(params.paging.page),
            where: {
                ...ownershipCheckWhereCondition(),
                ...prismaWhereFilter,
            },
            include: expandedImageCollectionIncluder,
            orderBy: [
                { createdAt: 'desc' },
                { name: 'asc' }
            ],
        })

        const defaultCover = await readDefaultCollectionCover()

        return collections.map(collection => expandImageCollection(collection, defaultCover))
    }
})

export const dynamicImageOperations = {
    visibility,
    readCollection,
    readCollectionPage,

    createCollection: defineOperation({
        dataSchema: dynamicImageSchemas.data.createCollection,
        authorizer: () => dynamicImageAuth.createCollection,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const visibilityRegular = await visibility.internal.create.internalCall({ prisma, data: { requirements: [] } })
            const visibilityAdmin = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: data.visibilityAdminRequirements },
            })

            return await prisma.imageCollection.create({
                data: {
                    name: data.collectionName,
                    description: data.collectionDescription,
                    visibilityRegular: {
                        connect: {
                            id: visibilityRegular.id
                        }
                    },
                    visibilityAdmin: {
                        connect: {
                            id: visibilityAdmin.id
                        }
                    }
                }
            })
        }
    }),

    destroyCollection: imageOperations.destroyCollection.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.destroyCollection.data({
            visibility: await readDoubleLevelMatrixOfCollection({ params, prisma })
        }),
        ownershipCheck,
    }),

    updateCollection: imageOperations.updateCollection.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.updateCollection.data({
            visibility: await readDoubleLevelMatrixOfCollection({ params, prisma })
        }),
        ownershipCheck,
    }),

    uploadImage: imageOperations.uploadImage.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.uploadImage.data({
            visibility: await readDoubleLevelMatrixOfCollection({ params, prisma })
        }),
        ownershipCheck,
        operationImplementationFields: { uploadAsStandardImage: null, allowedExtensions }
    }),

    uploadManyImages: imageOperations.uploadManyImages.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.uploadManyImages.data({
            visibility: await readDoubleLevelMatrixOfCollection({ params, prisma })
        }),
        ownershipCheck,
        operationImplementationFields: { allowedExtensions }
    }),

    readPageOfImagesInCollection: imageOperations.readPageOfImagesInCollection.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.readPageOfImagesInCollection.data({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({
                params: { collectionId: params.collectionId },
                prisma
            })
        }),
        ownershipCheck: ({ params, prisma }) => ownershipCheck({
            params: { collectionId: params.collectionId },
            prisma
        }),
    }),

    updateImageMeta: imageOperations.updateImageMeta.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.updateImageMeta.data({
            visibility: await readDoubleLevelMatrixOfImage({ params, prisma })
        }),
        ownershipCheck: imageOwnershipCheck,
    }),

    destroyImage: imageOperations.destroyImage.implement({
        authorizer: async ({ params, prisma }) => dynamicImageAuth.destroyImage.data({
            visibility: await readDoubleLevelMatrixOfImage({ params, prisma })
        }),
        ownershipCheck: imageOwnershipCheck,
    }),
} as const

function whereConditionWithOwnershipCheck(params: z.infer<typeof imageCollectionIdOrNameSchema>) {
    return {
        ...uniqueCollectionWhere(params),
        ...ownershipCheckWhereCondition()
    } satisfies Prisma.ImageCollectionWhereInput
}

/**
 * This where clause makes sure that the collections read through the dynamic image system are not special.
 * The special collections are not 'owned' by the dynamic system and should be read through the 'special' system.
 *
 * The 'update type' and 'destroy type' suboperations being implemented by this service make this check through the
 * standard `ownershipCheck`
 * atribute.
 */
function ownershipCheckWhereCondition() {
    return {
        special: null
    } satisfies Prisma.ImageCollectionWhereInput
}

/**
 * Checks whether a collection belongs to the dynamic image system (i.e., is not special).
 * This is a lightweight database check without going through the full readCollection operation,
 * which would apply visibility authorization. Ownership checks should verify ownership only,
 * not authorization.
 */
async function ownershipCheck({
    params,
    prisma
}: {
    params: z.infer<typeof imageCollectionIdOrNameSchema>
    prisma: PrismaPossibleTransaction<false>
}): Promise<boolean> {
    const collection = await prisma.imageCollection.findUnique({
        where: uniqueCollectionWhere(params),
        select: { special: true }
    })
    return collection !== null && collection.special === null
}

/**
 * The sub-service and the page address a collection by its id or by its name, the visibility by its id.
 */
async function readDoubleLevelMatrixOfCollection({
    params,
    prisma
}: {
    params: z.infer<typeof imageCollectionIdOrNameSchema>
    prisma: PrismaPossibleTransaction<false>
}) {
    const collectionId = 'collectionId' in params ? params.collectionId : (
        await prisma.imageCollection.findFirstOrThrow({
            where: whereConditionWithOwnershipCheck(params),
            select: { id: true },
        })
    ).id
    return visibility.internal.readDoubleLevelMatrix.internalCall({ params: { collectionId }, prisma })
}

/**
 * The visibility of the collection an image is in, for the operations on a single image.
 */
async function readDoubleLevelMatrixOfImage({
    params,
    prisma
}: {
    params: { imageId: number }
    prisma: PrismaPossibleTransaction<false>
}) {
    const collection = await imageOperations.readCollectionOfImage.internalCall({ params, prisma })
    return visibility.internal.readDoubleLevelMatrix.internalCall({ params: { collectionId: collection.id }, prisma })
}

/**
 * `ownershipCheck` for an image: whether the collection it is in belongs to the dynamic image
 * system. Reads the image and its collection in one query.
 */
async function imageOwnershipCheck({
    params,
    prisma
}: {
    params: { imageId: number }
    prisma: PrismaPossibleTransaction<false>
}): Promise<boolean> {
    const image = await prisma.image.findUnique({
        where: { id: params.imageId },
        select: { collection: { select: { special: true } } }
    })
    return image !== null && image.collection.special === null
}
