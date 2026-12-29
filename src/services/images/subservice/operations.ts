import '@ow-server-only'
import { imageCollectionContract, imageCollectionInternalContract } from './contract'
import { createRasterVariants, originalImageStore, placeholderDataUrlOf } from './imageFiles'
import { uniqueCollectionWhere } from './collections'
import { withProcessedFiles } from './withProcessedFiles'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { visibilityOperations } from '@/services/visibility/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError, Smorekopp } from '@/services/error'
import { StoreUnavailableError } from '@/services/store/locations'

export const imageOperations = {
    destroyCollection: defineSubOperation(imageCollectionContract.destroyCollection, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const stored = prisma8Of(prisma).orm.public.ImageCollection.whereUnique({ id: params.collectionId })
            const collection = await stored
                .select('visibilityAdminId', 'visibilityRegularId')
                .include('images', images => images
                    .select('id')
                    // Uses of an image that refuse to let it be deleted.
                    .include('flair', flair => flair.select('id'))
                    .include('promo', promo => promo.select('id'))
                    .include('ombul', ombul => ombul.select('id'))
                    .include('committee', committee => committee.select('id')))
                .first()
            if (!collection) throw new ServiceError('NOT FOUND', 'Fant ikke samlingen')

            const blockingUses = [
                { name: 'flair', used: collection.images.some(image => image.flair) },
                { name: 'promo', used: collection.images.some(image => image.promo) },
                { name: 'ombul-forside', used: collection.images.some(image => image.ombul) },
                { name: 'komitélogo', used: collection.images.some(image => image.committee) },
            ].filter(use => use.used).map(use => use.name)
            if (blockingUses.length) {
                throw new Smorekopp(
                    'BAD PARAMETERS',
                    `Samlingen kan ikke slettes fordi den har bilder som brukes som ${blockingUses.join(', ')}.`
                )
            }

            await orNotFound(stored.select('id').deleteFirst())
            await visibilityOperations.destroy.internalCall({
                prisma,
                params: { visibilityId: collection.visibilityAdminId },
            })
            await visibilityOperations.destroy.internalCall({
                prisma,
                params: { visibilityId: collection.visibilityRegularId },
            })
        }
    }),
    updateCollection: defineSubOperation(imageCollectionContract.updateCollection, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const { Image, ImageCollection } = prisma8Of(prisma).orm.public
            if (data.coverImageId !== undefined) {
                const image = await Image.whereUnique({ id: data.coverImageId }).select('collectionId').first()

                if (!image) {
                    throw new ServiceError('NOT FOUND', 'Bilde ikke funnet')
                }

                if (image.collectionId !== params.collectionId) {
                    throw new Smorekopp(
                        'BAD DATA',
                        'Bildet må tilhøre samlingen du redigerer'
                    )
                }
            }

            return await orNotFound(ImageCollection.whereUnique({ id: params.collectionId }).updateFirst({
                name: data.collectionName,
                description: data.collectionDescription,
                coverImageId: data.coverImageId,
            }))
        }
    }),

    /**
     * On upload time, only the original is saved to the store synchronously (plus a tiny inline
     * blur placeholder) - the real resized/avif variants are produced in the background by
     * processImageVariants, so this stays fast enough to run inside a caller's transaction. An
     * original whose image is never committed is an orphan, which the store destroys.
     *
     * Svg uploads skip all of that: a vector is already the right file at every resolution, so
     * there is nothing to resize and nothing to stand in while it happens.
     *
     * Which extensions this implementation accepts is decided by the implementer - committee logos
     * take svg only, profile images and ombul covers take raster only, and the rest take everything.
     */
    uploadImage: defineSubOperation(imageCollectionInternalContract.uploadImage, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const { imageFile, imageLicenseId, ...meta } = data
            // The file is checked before anything is written: its content decides its type, out of this
            // implementation's subset, and a raster image is decoded to make its placeholder, which turns
            // away anything sharp cannot read. The type also decides whether this is a vector or
            // something the worker has to resize.
            const buffer = Buffer.from(await imageFile.arrayBuffer())
            const ext = originalImageStore.storableExtension(buffer, params.allowedExtensions)
            const placeholderDataUrl = ext === 'svg' ? null : await placeholderDataUrlOf(buffer)

            const original = await originalImageStore.createFile(buffer, params.allowedExtensions)
            const { Image, ImageCollection } = prisma8Of(prisma).orm.public
            const collection = await ImageCollection.where(uniqueCollectionWhere(params)).select('id').firstOrThrow()
            return await Image.with(withProcessedFiles).create({
                name: meta.imageName,
                alt: meta.imageAlt,
                license: imageLicenseId ? license => license.connect({ id: imageLicenseId }) : undefined,
                credit: meta.imageCredit,
                standardImage: params.uploadAsStandardImage,
                fsLocationOriginal: original.name,
                extOriginal: original.ext,
                collectionId: collection.id,
                type: original.ext === 'svg' ? 'SVG' : 'RASTER',
                placeholderDataUrl,
            })
        }
    }),

    /**
     * Swaps the file behind an existing image in place, keeping its id - and with it every relation
     * pointing at it - intact. The new original is stored the same way uploadImage stores one, and
     * the old variants are dropped so the background worker produces fresh ones. The old files are
     * orphans once the row points at the new ones, which the store destroys.
     *
     * Nothing is written when the new file is byte for byte the stored original, so this is cheap to
     * call on every run for an image whose source of truth lives outside the database.
     */
    replaceImageFile: defineSubOperation(imageCollectionInternalContract.replaceImageFile, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { allowedExtensions, ...params }, data: { imageFile } }) => {
            const image = await prisma8Of(prisma).orm.public.Image
                .whereUnique({ id: params.imageId })
                .select('id', 'fsLocationOriginal')
                .firstOrThrow()

            const buffer = Buffer.from(await imageFile.arrayBuffer())
            const storedOriginal = await originalImageStore.readFile(image.fsLocationOriginal).catch((error: unknown) => {
                // A missing original is exactly what replacing it repairs.
                if (error instanceof ServiceError && error.errorCode === 'NOT FOUND') return null
                throw error
            })
            if (storedOriginal?.equals(buffer)) return { replaced: false }

            // Checked before it is written, as uploadImage does.
            const ext = originalImageStore.storableExtension(buffer, allowedExtensions)
            const placeholderDataUrl = ext === 'svg' ? null : await placeholderDataUrlOf(buffer)

            const original = await originalImageStore.createFile(buffer, allowedExtensions)
            await prisma.$transaction(async (tx) => {
                const { Image, ProcessedImageFiles } = prisma8Of(tx).orm.public
                await ProcessedImageFiles.where({ imageId: image.id }).deleteAndCount()
                await orNotFound(Image.whereUnique({ id: image.id }).select('id').updateFirst({
                    type: original.ext === 'svg' ? 'SVG' : 'RASTER',
                    fsLocationOriginal: original.name,
                    extOriginal: original.ext,
                    placeholderDataUrl,
                    processingStartedAt: null,
                    processingAttempts: 0,
                    processingError: null,
                }))
            })

            return { replaced: true }
        }
    }),

    /**
     * Produces the real avif variants for an already-uploaded image.
     * See createRasterVariants for which tiers get skipped.
     * Called by the background worker container (src/workers/definitions.ts), never directly from a request.
     */
    processImageVariants: defineSubOperation(imageCollectionInternalContract.processImageVariants, {
        read: false,
        operation: async ({ prisma, params }) => {
            const { Image, ProcessedImageFiles } = prisma8Of(prisma).orm.public
            const stored = Image.whereUnique({ id: params.imageId })
            const image = await stored.select('id', 'type', 'fsLocationOriginal').firstOrThrow()
            if (image.type !== 'RASTER') {
                throw new ServiceError('BAD PARAMETERS', `Image ${image.id} is an svg and has no variants to process`)
            }
            try {
                const buffer = await originalImageStore.readFile(image.fsLocationOriginal)
                const variants = await createRasterVariants(buffer)
                await ProcessedImageFiles.createAndCount([{
                    imageId: image.id,
                    fsLocationMicroSize: variants.micro?.fsLocation,
                    widthMicroSize: variants.micro?.width,
                    heightMicroSize: variants.micro?.height,
                    fsLocationTinySize: variants.tiny.fsLocation,
                    widthTinySize: variants.tiny.width,
                    heightTinySize: variants.tiny.height,
                    fsLocationSmallSize: variants.small?.fsLocation,
                    widthSmallSize: variants.small?.width,
                    heightSmallSize: variants.small?.height,
                    fsLocationMediumSize: variants.medium?.fsLocation,
                    widthMediumSize: variants.medium?.width,
                    heightMediumSize: variants.medium?.height,
                    fsLocationLargeSize: variants.large?.fsLocation,
                    widthLargeSize: variants.large?.width,
                    heightLargeSize: variants.large?.height,
                    fsLocationHugeSize: variants.huge?.fsLocation,
                    widthHugeSize: variants.huge?.width,
                    heightHugeSize: variants.huge?.height,
                }])
                return { success: true }
            } catch (error) {
                // A store outage says nothing about the image, so the attempt the claim counted is
                // given back, and the image is tried again once its claim goes stale.
                await orNotFound(stored.select('id').updateFirst(({ processingAttempts }, { fns }) => ({
                    processingAttempts: error instanceof StoreUnavailableError
                        ? fns.raw`${processingAttempts} - 1`.returns('pg/int4@1')
                        : undefined,
                    processingError: String(error),
                })))
                return { success: false, error: String(error) }
            }
        }
    }),

    readPageOfImagesInCollection: defineSubOperation(imageCollectionContract.readPageOfImagesInCollection, {
        read: true,
        operation: async ({ prisma, params: { collectionId, paging: { page: { cursor, pageSize } } } }) =>
            await prisma8Of(prisma).orm.public.Image
                .with(withProcessedFiles)
                .where({ collectionId })
                .orderBy(({ id }) => id.asc())
                .with(sorted => cursor && sorted.cursor({ id: cursor.imageId }))
                .limit(pageSize)
                .all(),
    }),

    updateImageMeta: defineSubOperation(imageCollectionContract.updateImageMeta, {
        read: false,
        operation: async ({ prisma, params, data: { imageLicenseId, ...meta } }) => await orNotFound(
            prisma8Of(prisma).orm.public.Image
                .with(withProcessedFiles)
                .whereUnique({ id: params.imageId })
                .updateFirst({
                    license: imageLicenseId === undefined ? undefined : license => (
                        imageLicenseId ? license.connect({ id: imageLicenseId }) : license.disconnect()
                    ),
                    name: meta.imageName,
                    alt: meta.imageAlt,
                    credit: meta.imageCredit,
                })
        )
    }),

    /** Deletes the image. Its files are orphans from then on, which the store destroys. */
    destroyImage: defineSubOperation(imageCollectionContract.destroyImage, {
        read: false,
        operation: async ({ prisma, params }) => {
            await orNotFound(
                prisma8Of(prisma).orm.public.Image.whereUnique({ id: params.imageId }).select('id').deleteFirst()
            )
        }
    }),

    readCollectionOfImage: defineSubOperation(imageCollectionInternalContract.readCollectionOfImage, {
        read: true,
        operation: async ({ prisma, params }) => (
            await prisma8Of(prisma).orm.public.Image
                .whereUnique({ id: params.imageId })
                .select('id')
                .include('collection')
                .firstOrThrow()
        ).collection
    })
} as const
