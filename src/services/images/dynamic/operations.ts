import '@ow-server-only'
import { dynamicImageContract } from './contract'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { implementImageCollectionOperations } from '@/services/images/subservice/implement'
import { expandImageCollection, uniqueCollectionWhere } from '@/services/images/subservice/collections'
import { allowedExtensions, expandedImageCollectionIncluder } from '@/services/images/subservice/constants'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import type { imageCollectionIdOrNameSchema } from '@/services/images/subservice/schemas'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { ImageCollection, Prisma } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

/** The newest first. The name of a collection is unique. */
const collectionPageOrder: SortKeys<
    Pick<ImageCollection, 'createdAt' | 'name'>,
    Prisma.ImageCollectionWhereInput,
    Prisma.ImageCollectionOrderByWithRelationInput
> = [
    { cursor: 'createdAt', direction: 'desc', column: <At>(createdAt: At) => ({ createdAt }) },
    { cursor: 'name', column: <At>(name: At) => ({ name }) },
]

async function readDefaultCollectionCover() {
    return standardImageCollectionOperations.readStandardImage.internalCall({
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

export const dynamicImageOperations = {
    visibility,

    readCollection: defineOperation(dynamicImageContract.readCollection, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await readDoubleLevelMatrixOfCollection({ params, prisma }),
        }),
        operation: async ({ prisma, params }) => {
            const collection = await prisma.imageCollection.findFirstOrThrow({
                where: whereConditionWithOwnershipCheck(params),
                include: expandedImageCollectionIncluder,
            })
            return expandImageCollection(collection, await readDefaultCollectionCover())
        }
    }),

    readCollectionPage: defineOperation(dynamicImageContract.readCollectionPage, {
        read: true,
        authorizerData: ({ params }) => ({
            onlyAdministrated: params.paging.details.showOnlyCollectionsSessionAdministrates,
        }),
        operation: async ({ prisma, params }, prismaWhereFilter) => {
            const { where, ...selection } = sortedPageSelection(params.paging.page, collectionPageOrder)
            const collections = await prisma.imageCollection.findMany({
                ...selection,
                where: { AND: [{ ...ownershipCheckWhereCondition(), ...prismaWhereFilter }, where] },
                include: expandedImageCollectionIncluder,
            })

            const defaultCover = await readDefaultCollectionCover()

            return collections.map(collection => expandImageCollection(collection, defaultCover))
        }
    }),

    createCollection: defineOperation(dynamicImageContract.createCollection, {
        read: false,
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

    imageCollection: implementImageCollectionOperations(dynamicImageContract.imageCollection, {
        allowedExtensions,
        ownsCollection: ownershipCheck,
        authorizerData: async ({ collectionId, prisma }) => ({
            visibility: await visibility.internal.readDoubleLevelMatrix.internalCall({ params: { collectionId }, prisma }),
        }),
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
async function ownershipCheck({ collectionId, prisma }: {
    collectionId: number,
    prisma: PrismaPossibleTransaction<false>,
}): Promise<boolean> {
    const collection = await prisma.imageCollection.findUnique({
        where: { id: collectionId },
        select: { special: true }
    })
    return collection !== null && collection.special === null
}

/** The page addresses a collection by its name, and the visibility by its id. */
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
