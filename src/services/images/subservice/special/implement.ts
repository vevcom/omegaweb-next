import '@ow-server-only'
import { specialCollectionContract } from './contract'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { imageOperations } from '@/services/images/subservice/operations'
import { expandImageCollection } from '@/services/images/subservice/collections'
import { expandedImageCollectionIncluder, type ImageExtension } from '@/services/images/subservice/constants'
import { imageSchemas } from '@/services/images/subservice/schemas'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'
import { visibilityOperations } from '@/services/visibility/operations'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { ExpandedImage, ExpandedImageCollection, SpecialCollectionRule } from '@/services/images/subservice/types'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { ServiceOperation } from '@/services/serviceOperation'
import type { z } from 'zod'

/**
 * The operations of one special collection, from its owner's implementation of
 * `specialCollectionContract`, whose rules decide who may look through it. Every operation here
 * reaches this collection alone, so the owner writes no ownership check. An owner not yet in the
 * contract form gives its panel rule as `imagePanelAuth` instead.
 */
export function implementSpecialCollection<ReadMark, PageMark>(
    collection: ImplementedSpecialCollection<ReadMark, PageMark>,
    setup: SpecialCollectionSetup,
): ReturnType<typeof implementedOfEntries<ReadMark, PageMark>>
export function implementSpecialCollection(
    setup: SpecialCollectionSetup & { imagePanelAuth: Authorizer },
): ReturnType<typeof implementedOfAuthorizer>
export function implementSpecialCollection<ReadMark, PageMark>(
    collectionOrSetup:
        | ImplementedSpecialCollection<ReadMark, PageMark>
        | SpecialCollectionSetup & { imagePanelAuth: Authorizer },
    setup?: SpecialCollectionSetup,
) {
    if ('imagePanelAuth' in collectionOrSetup) return implementedOfAuthorizer(collectionOrSetup)
    if (!setup) throw new ServiceError('SERVER ERROR', 'A special collection was implemented with no setup.')
    return implementedOfEntries(collectionOrSetup, setup)
}

/** What every special collection gives, in either form, for what reads them all: the seeder and the image panels. */
export type SpecialCollectionImplementation = ReturnType<typeof specialCollectionParts>['shared'] & {
    readonly readCollection: ServiceOperation<false, ExpandedImageCollection>,
    readonly readPageOfImagesInCollection: ServiceOperation<
        false, ExpandedImage[], typeof imageSchemas.params.readPageOfImagesInSpecialCollection
    >,
}

/** An owner's implementation of `specialCollectionContract`, on a key of its contract. */
type ImplementedSpecialCollection<ReadMark, PageMark> = {
    readonly readCollection: ImplementedEntry<
        typeof specialCollectionContract.readCollection, ReadMark, SpecialCollectionRule, undefined
    >,
    readonly readPageOfImagesInCollection: ImplementedEntry<
        typeof specialCollectionContract.readPageOfImagesInCollection, PageMark, SpecialCollectionRule, undefined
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

function implementedOfEntries<ReadMark, PageMark>(
    collection: ImplementedSpecialCollection<ReadMark, PageMark>,
    setup: SpecialCollectionSetup,
) {
    const { shared, readCollectionInternal, readPageOfImages } = specialCollectionParts(setup)
    return {
        ...shared,
        readCollection: defineSubOperation(specialCollectionContract.readCollection, {
            operation: ({ prisma }) => readCollectionInternal({ prisma }),
        }).implement(collection.readCollection, { ownershipCheck: () => true }),
        readPageOfImagesInCollection: defineSubOperation(specialCollectionContract.readPageOfImagesInCollection, {
            operation: ({ prisma, params }) => readPageOfImages({ prisma, paging: params.paging }),
        }).implement(collection.readPageOfImagesInCollection, { ownershipCheck: () => true }),
    } as const
}

function implementedOfAuthorizer({ imagePanelAuth, ...setup }: SpecialCollectionSetup & { imagePanelAuth: Authorizer }) {
    const { shared, readCollectionInternal, readPageOfImages } = specialCollectionParts(setup)
    return {
        ...shared,
        readCollection: defineOperation({
            authorizer: () => imagePanelAuth,
            operation: async ({ prisma }) => readCollectionInternal({ prisma }),
        }),
        readPageOfImagesInCollection: defineOperation({
            authorizer: () => imagePanelAuth,
            paramsSchema: imageSchemas.params.readPageOfImagesInSpecialCollection,
            operation: async ({ prisma, params }) => readPageOfImages({ prisma, paging: params.paging }),
        }),
    } as const
}

/** What a special collection is in either form: its internal operations, and the reads its panel's operations run. */
function specialCollectionParts({ special, allowedExtensions, config }: SpecialCollectionSetup) {
    /**
     * Special collections are not editable through the site, so an existing one is brought in line
     * with the config (name and description), while a missing one is created. The special
     * collections are created lazily, by whatever reads them first, sometimes inside another
     * service's transaction and sometimes not.
     */
    const generateFromConfig = defineSubOperation({
        transaction: 'RUNS_IN',
        operation: () => async ({ prisma }) => {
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
            // by the owning service's rules for its panel. This is because each special collection's access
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
     * not `readCollection`, whose panel rule would demand panel access of every caller, for
     * instance of a member uploading their own profile picture.
     */
    const readCollectionInternal = async (
        { prisma }: { prisma: PrismaPossibleTransaction<false> }
    ): Promise<ExpandedImageCollection> => {
        const collection = await prisma.imageCollection.findUnique({
            where: {
                special,
            },
            include: expandedImageCollectionIncluder,
        })
        // Note: we do not pass the a standard image in here as calling
        // on the standard images service might cause an infinite loop,
        // as the standard collection is read to validate that the standard
        // image is in a correct state.
        if (collection) return expandImageCollection(collection, null)

        logger.error(`
            Special collection with special ${special} not found
            It must therefore be created from the config.
        `)

        return generateFromConfig.internalCall({ prisma })
    }

    const readPageOfImages = async ({ prisma, paging }: {
        prisma: PrismaPossibleTransaction<false>,
        paging: SpecialCollectionPaging,
    }) => {
        const collection = await readCollectionInternal({ prisma })
        return imageOperations.readPageOfImagesInCollection.internalCall({
            params: {
                paging,
                collectionId: collection.id,
            },
        })
    }

    /**
     * Refuses an image of another collection. The internal operations are only reached from the
     * owning service's own code, but checking costs one query and catches a bug that would otherwise
     * delete another collection's image.
     */
    const assertImageInCollection = async (prisma: PrismaPossibleTransaction<false>, imageId: number) => {
        const collection = await readCollectionInternal({ prisma })
        const image = await prisma.image.findFirst({
            where: {
                id: imageId,
                collectionId: collection.id,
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

    const uploadImage = defineSubOperation({
        dataSchema: () => imageSchemas.data.uploadImage,
        operation: () => async ({ prisma, data }) =>
            imageOperations.uploadImage.internalCall({
                params: {
                    collectionId: (await readCollectionInternal({ prisma })).id,
                },
                data,
                operationImplementationFields: { uploadAsStandardImage: null, allowedExtensions }
            })
    })

    const destroyImage = defineSubOperation({
        paramsSchema: () => imageSchemas.params.destroyImage,
        operation: () => async ({ prisma, params }) => {
            await assertImageInCollection(prisma, params.imageId)
            return imageOperations.destroyImage.internalCall({ params })
        }
    })

    return {
        shared: {
            special,

            internal: {
                read: defineSubOperation({
                    operation: () => ({ prisma }) => readCollectionInternal({ prisma }),
                }),
                generateFromConfig,
                uploadImage,
                destroyImage,
            },
        },
        readCollectionInternal,
        readPageOfImages,
    } as const
}

type SpecialCollectionPaging = z.infer<typeof imageSchemas.params.readPageOfImagesInSpecialCollection>['paging']
