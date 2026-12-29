import '@ow-server-only'
import { dynamicImageContract } from './contract'
import { levelPassedBy } from '@/auth/visibility/passedBy'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { implementImageCollectionOperations } from '@/services/images/subservice/implement'
import { uniqueCollectionWhere } from '@/services/images/subservice/collections'
import { expandImageCollection, withCover } from '@/services/images/subservice/withCover'
import { allowedExtensions } from '@/services/images/subservice/constants'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import type { imageCollectionIdOrNameSchema } from '@/services/images/subservice/schemas'
import type { z } from 'zod'

async function readDefaultCollectionCover() {
    return standardImageCollectionOperations.readStandardImage.internalCall({
        params: { standardImage: 'DEFAULT_IMAGE_COLLECTION_COVER' }
    })
}

const visibility = implementDoubleLevelVisibilityOperations(dynamicImageContract.visibility, {
    readDoubleLevel: async ({ prisma, implementationParams }) => {
        const collection = await prisma8Of(prisma).orm.public.ImageCollection
            .where(whereConditionWithOwnershipCheck(implementationParams))
            .select('id')
            .include('visibilityRegular', regularLevel => regularLevel.with(withRequirements))
            .include('visibilityAdmin', adminLevel => adminLevel.with(withRequirements))
            .firstOrThrow()
        return linked('ImageCollection', collection)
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
            const collection = await prisma8Of(prisma).orm.public.ImageCollection
                .with(withCover)
                .where(whereConditionWithOwnershipCheck(params))
                .firstOrThrow()
            return expandImageCollection(collection, await readDefaultCollectionCover())
        }
    }),

    readCollectionPage: defineOperation(dynamicImageContract.readCollectionPage, {
        read: true,
        authorizerData: ({ params }) => ({
            onlyAdministrated: params.paging.details.showOnlyCollectionsSessionAdministrates,
        }),
        operation: async ({ prisma, params: { paging: { page: { cursor, pageSize } } } }, filter) => {
            const collections = await prisma8Of(prisma).orm.public.ImageCollection
                .with(withCover)
                .where(ownershipCheckWhereCondition())
                .with(owned => filter && owned.where(levelPassedBy(filter.visibleTo, filter.level)))
                .orderBy([({ createdAt }) => createdAt.desc(), ({ name }) => name.asc()])
                .with(sorted => cursor && sorted.cursor(cursor))
                .limit(pageSize)
                .all()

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

            return await prisma8Of(prisma).orm.public.ImageCollection.create({
                name: data.collectionName,
                description: data.collectionDescription,
                visibilityRegularId: visibilityRegular.id,
                visibilityAdminId: visibilityAdmin.id,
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
    }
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
    }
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
    const collection = await prisma8Of(prisma).orm.public.ImageCollection
        .whereUnique({ id: collectionId })
        .select('special')
        .first()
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
        await prisma8Of(prisma).orm.public.ImageCollection
            .where(whereConditionWithOwnershipCheck(params))
            .select('id')
            .firstOrThrow()
    ).id
    return visibility.internal.readDoubleLevelMatrix.internalCall({ params: { collectionId }, prisma })
}
