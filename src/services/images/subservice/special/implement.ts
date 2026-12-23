import '@ow-server-only'
import { specialCollectionContract, specialCollectionInternalContract } from './contract'
import { defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { imageOperations } from '@/services/images/subservice/operations'
import { expandImageCollection } from '@/services/images/subservice/collections'
import { expandedImageCollectionIncluder, type ImageExtension } from '@/services/images/subservice/constants'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'
import { visibilityOperations } from '@/services/visibility/operations'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { ExpandedImageCollection, SpecialCollectionAuthorizer } from '@/services/images/subservice/types'
import type { ImplementedEntry } from '@/services/serviceContract'

/**
 * The operations of one special collection, from its owner's implementation of
 * `specialCollectionContract`, whose authorizers decide who may look through it. Every operation here
 * reaches this collection alone, so the owner writes no ownership check.
 */
export function implementSpecialCollection<ReadMark, PageMark>(
    collection: ImplementedSpecialCollection<ReadMark, PageMark>,
    { special, allowedExtensions, config }: SpecialCollectionSetup,
) {
    /**
     * Special collections are not editable through the site, so an existing one is brought in line
     * with the config (name and description), while a missing one is created. The special
     * collections are created lazily, by whatever reads them first, sometimes inside another
     * service's transaction and sometimes not.
     */
    const generateFromConfig = defineSubOperation(specialCollectionInternalContract.generateFromConfig, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma }) => {
            const existing = await prisma.imageCollection.findUnique({
                where: { special },
                select: { id: true },
            })
            if (existing) {
                const updated = await prisma.imageCollection.update({
                    where: { special },
                    data: {
                        name: config.name,
                        description: config.description,
                    },
                    include: expandedImageCollectionIncluder,
                })
                return expandImageCollection(updated, null)
            }

            // Special collections don't use visibility for authorization. Instead, authorization is handled
            // by the owning service's authorizers for its panel. This is because each special collection's access
            // model is specific to its owning service.
            // Empty visibilities are required by the schema but unused; ownershipCheck in the dynamic system
            // prevents special collections from being accessed through the dynamic image operations.
            const visibilityRegular = await visibilityOperations.create.internalCall({ prisma })
            const visibilityAdmin = await visibilityOperations.create.internalCall({ prisma })

            const created = await prisma.imageCollection.create({
                data: {
                    special,
                    name: config.name,
                    description: config.description,
                    visibilityAdmin: {
                        connect: {
                            id: visibilityAdmin.id,
                        }
                    },
                    visibilityRegular: {
                        connect: {
                            id: visibilityRegular.id,
                        }
                    }
                },
                include: expandedImageCollectionIncluder,
            })
            return expandImageCollection(created, null)
        }
    })

    /**
     * The unauthorized read of the collection, exposed as `internal.read`. Server code uses it and
     * not `readCollection`, whose panel authorizer would demand panel access of every caller, for
     * instance of a member uploading their own profile picture.
     */
    const readCollectionInternal = async (
        { prisma }: { prisma: PrismaPossibleTransaction<false> }
    ): Promise<ExpandedImageCollection> => {
        const stored = await prisma.imageCollection.findUnique({
            where: {
                special,
            },
            include: expandedImageCollectionIncluder,
        })
        // Note: we do not pass the a standard image in here as calling
        // on the standard images service might cause an infinite loop,
        // as the standard collection is read to validate that the standard
        // image is in a correct state.
        if (stored) return expandImageCollection(stored, null)

        logger.error(`
            Special collection with special ${special} not found
            It must therefore be created from the config.
        `)

        return generateFromConfig.internalCall({ prisma })
    }

    /**
     * Refuses an image of another collection. The internal operations are only reached from the
     * owning service's own code, but checking costs one query and catches a bug that would otherwise
     * delete another collection's image.
     */
    const assertImageInCollection = async (prisma: PrismaPossibleTransaction<false>, imageId: number) => {
        const { id: collectionId } = await readCollectionInternal({ prisma })
        const image = await prisma.image.findFirst({
            where: {
                id: imageId,
                collectionId,
            },
            select: { id: true }
        })
        if (!image) {
            throw new ServiceError(
                'BAD PARAMETERS',
                `Image ${imageId} is not part of the special collection ${special}`
            )
        }
    }

    const uploadImage = defineSubOperation(specialCollectionInternalContract.uploadImage, {
        read: false,
        operation: async ({ prisma, data }) =>
            imageOperations.uploadImage.internalCall({
                params: {
                    collectionId: (await readCollectionInternal({ prisma })).id,
                    uploadAsStandardImage: null,
                    allowedExtensions,
                },
                data,
            })
    })

    const destroyImage = defineSubOperation(specialCollectionInternalContract.destroyImage, {
        read: false,
        operation: async ({ prisma, params }) => {
            await assertImageInCollection(prisma, params.imageId)
            return imageOperations.destroyImage.internalCall({ params })
        }
    })

    return {
        special,

        internal: {
            read: defineSubOperation(specialCollectionInternalContract.read, {
                read: false,
                operation: ({ prisma }) => readCollectionInternal({ prisma }),
            }),
            generateFromConfig,
            uploadImage,
            destroyImage,
        },

        readCollection: defineSubOperation(specialCollectionContract.readCollection, {
            read: false,
            operation: ({ prisma }) => readCollectionInternal({ prisma }),
        }).implement(collection.readCollection, { ownershipCheck: () => true }),
        readPageOfImagesInCollection: defineSubOperation(specialCollectionContract.readPageOfImagesInCollection, {
            read: false,
            operation: async ({ prisma, params }) => imageOperations.readPageOfImagesInCollection.internalCall({
                params: {
                    paging: params.paging,
                    collectionId: (await readCollectionInternal({ prisma })).id,
                },
            }),
        }).implement(collection.readPageOfImagesInCollection, { ownershipCheck: () => true }),
    } as const
}

/** What every special collection gives, for what reads them all: the seeder and the image panels. */
export type SpecialCollectionImplementation = ReturnType<typeof implementSpecialCollection>

/** An owner's implementation of `specialCollectionContract`, on a key of its contract. */
type ImplementedSpecialCollection<ReadMark, PageMark> = {
    readonly readCollection: ImplementedEntry<
        typeof specialCollectionContract.readCollection, ReadMark, SpecialCollectionAuthorizer, undefined
    >,
    readonly readPageOfImagesInCollection: ImplementedEntry<
        typeof specialCollectionContract.readPageOfImagesInCollection, PageMark, SpecialCollectionAuthorizer, undefined
    >,
}

type SpecialCollectionSetup = {
    special: SpecialCollection,
    /**
     * Which of the image system's extensions this collection accepts on upload.
     * Some special collection may only for example expect svg files, while others may only expect
     * raster images.
     */
    allowedExtensions: readonly ImageExtension[],
    config: {
        name: string,
        description: string,
    },
}
