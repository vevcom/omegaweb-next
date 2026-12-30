import '@ow-server-only'
import { imageCollectionContract, imageCollectionInternalContract } from './contract'
import { expandedImageIncluder, imagePageOrder } from './constants'
import { createJpegVariant, createRasterVariants, originalImageStore, placeholderDataUrlOf } from './imageFiles'
import { uniqueCollectionWhere } from './collections'
import { doubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError, Smorekopp } from '@/services/error'
import { StoreUnavailableError } from '@/services/store/locations'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import type { ImageExtension } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export const imageOperations = {
    destroyCollection: defineSubOperation(imageCollectionContract.destroyCollection, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const collection = await prisma.imageCollection.findUnique({
                where: { id: params.collectionId },
                include: {
                    images: {
                        select: {
                            // Uses of an image that refuse to let it be deleted.
                            flair: { select: { id: true } },
                            promo: { select: { id: true } },
                            ombul: { select: { id: true } },
                            committee: { select: { id: true } },
                        }
                    }
                }
            })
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

            await prisma.imageCollection.delete({
                where: { id: params.collectionId },
            })
            await doubleLevelVisibilityOperations.destroyLevels.internalCall({ prisma, params: collection })
        }
    }),
    updateCollection: defineSubOperation(imageCollectionContract.updateCollection, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            if (data.coverImageId !== undefined) {
                const image = await prisma.image.findUnique({
                    where: { id: data.coverImageId },
                    select: { collectionId: true }
                })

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

            return prisma.imageCollection.update({
                where: { id: params.collectionId },
                data: {
                    name: data.collectionName,
                    description: data.collectionDescription,
                    coverImage: {
                        connect: data.coverImageId ? {
                            id: data.coverImageId
                        } : undefined
                    }
                }
            })
        }
    }),

    /**
     * On upload time, only the original is saved to the store synchronously (plus a tiny inline
     * blur placeholder) - the real resized variants are produced in the background by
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
            const { imageFile, ...meta } = data
            const { buffer, placeholderDataUrl } = await checkedUpload(imageFile, params.allowedExtensions)
            const original = await originalImageStore.createFile(buffer, params.allowedExtensions)
            return await prisma.image.create({
                data: {
                    name: meta.imageName,
                    alt: meta.imageAlt,
                    license: meta.imageLicenseId ? { connect: { id: meta.imageLicenseId } } : undefined,
                    credit: meta.imageCredit,
                    standardImage: params.uploadAsStandardImage,
                    originalFile: { connect: { name: original.name } },
                    extOriginal: original.ext,
                    collection: {
                        connect: uniqueCollectionWhere(params)
                    },
                    type: original.ext === 'svg' ? 'SVG' : 'RASTER',
                    placeholderDataUrl,
                },
                include: expandedImageIncluder,
            })
        }
    }),

    /**
     * Uploads all the images or none, so that a refused upload may be sent again whole. All is checked
     * before any file is stored, and the rows are made in one statement.
     */
    uploadImages: defineSubOperation(imageCollectionInternalContract.uploadImages, {
        read: false,
        operation: async ({ prisma, params: { collectionId, allowedExtensions }, data }) => {
            const uploads = []
            for (const { imageFile, ...meta } of data.images) {
                const checked = await checkedUpload(imageFile, allowedExtensions).catch((error: unknown) => {
                    throw namingFile(error, imageFile)
                })
                uploads.push({ ...meta, ...checked })
            }
            const licenses = await prisma.license.findMany({
                where: { id: { in: uploads.flatMap(({ imageLicenseId }) => imageLicenseId ?? []) } },
            })
            const licenseOf = (id: number | null | undefined) => licenses.find(license => license.id === id)
            if (uploads.some(({ imageLicenseId }) => imageLicenseId && !licenseOf(imageLicenseId))) {
                throw new ServiceError('NOT FOUND', 'Fant ikke lisensen')
            }

            const rows: Prisma.ImageCreateManyInput[] = []
            for (const { buffer, placeholderDataUrl, imageLicenseId, ...meta } of uploads) {
                const license = licenseOf(imageLicenseId)
                const original = await originalImageStore.createFile(buffer, allowedExtensions)
                rows.push({
                    name: meta.imageName,
                    alt: meta.imageAlt,
                    licenseName: license?.name,
                    licenseLink: license?.link,
                    credit: meta.imageCredit,
                    fsLocationOriginal: original.name,
                    extOriginal: original.ext,
                    collectionId,
                    type: original.ext === 'svg' ? 'SVG' : 'RASTER',
                    placeholderDataUrl,
                })
            }
            await prisma.image.createMany({ data: rows })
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
            const image = await prisma.image.findUniqueOrThrow({
                where: { id: params.imageId },
                select: { id: true, fsLocationOriginal: true },
            })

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
                await tx.processedImageFiles.deleteMany({
                    where: { imageId: image.id },
                })
                await tx.image.update({
                    where: { id: image.id },
                    data: {
                        type: original.ext === 'svg' ? 'SVG' : 'RASTER',
                        fsLocationOriginal: original.name,
                        extOriginal: original.ext,
                        placeholderDataUrl,
                        processingStartedAt: null,
                        processingAttempts: 0,
                        processingError: null,
                    }
                })
            })

            return { replaced: true }
        }
    }),

    /**
     * Produces the variants an already-uploaded image lacks: the avifs, unless it has them, and then
     * its jpeg. The avifs are recorded first, so an image whose jpeg fails is shown all the same, and
     * is tried again for the jpeg alone. See createRasterVariants for which tiers get skipped.
     * Called by the background worker container (src/workers/definitions.ts), never directly from a request.
     */
    processImageVariants: defineSubOperation(imageCollectionInternalContract.processImageVariants, {
        read: false,
        operation: async ({ prisma, params }) => {
            const image = await prisma.image.findUniqueOrThrow({
                where: { id: params.imageId },
                include: expandedImageIncluder,
            })
            if (image.type !== 'RASTER') {
                throw new ServiceError('BAD PARAMETERS', `Image ${image.id} is an svg and has no variants to process`)
            }
            try {
                const buffer = await originalImageStore.readFile(image.fsLocationOriginal)
                let processedFiles = image.processedFiles
                if (!processedFiles) {
                    const variants = await createRasterVariants(buffer)
                    processedFiles = await prisma.processedImageFiles.create({
                        data: {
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
                        }
                    })
                }
                if (processedFiles.fsLocationJpeg === null) {
                    const jpeg = await createJpegVariant(buffer)
                    // By the id of the row and not of the image, so the jpeg of a file that has been replaced
                    // meanwhile is not written into the row of the new one. That there is no row then is no
                    // failure, so this is an updateMany: the jpeg is left an orphan.
                    await prisma.processedImageFiles.updateMany({
                        where: { id: processedFiles.id },
                        data: { fsLocationJpeg: jpeg.fsLocation, widthJpeg: jpeg.width, heightJpeg: jpeg.height },
                    })
                }
                return { success: true }
            } catch (error) {
                // A store outage says nothing about the image, so the attempt the claim counted is
                // given back, and the image is tried again once its claim goes stale.
                await prisma.image.update({
                    where: { id: image.id },
                    data: {
                        processingAttempts: error instanceof StoreUnavailableError ? { decrement: 1 } : undefined,
                        processingError: String(error),
                    }
                })
                return { success: false, error: String(error) }
            }
        }
    }),

    readPageOfImagesInCollection: defineSubOperation(imageCollectionContract.readPageOfImagesInCollection, {
        read: true,
        operation: async ({ prisma, params }) => await prisma.image.findMany({
            ...sortedPageSelection(params.paging.page, imagePageOrder, { collectionId: params.collectionId }),
            include: expandedImageIncluder,
        }),
    }),

    updateImageMeta: defineSubOperation(imageCollectionContract.updateImageMeta, {
        read: false,
        operation: async ({ prisma, params, data }) =>
            await prisma.image.update({
                where: {
                    id: params.imageId,
                },
                include: expandedImageIncluder,
                data: {
                    license: data.imageLicenseId !== undefined ? {
                        ...(data.imageLicenseId ? { connect: { id: data.imageLicenseId } } : { disconnect: true })
                    } : undefined,
                    name: data.imageName,
                    alt: data.imageAlt,
                    credit: data.imageCredit,
                }
            })
    }),

    /** Deletes the image. Its files are orphans from then on, which the store destroys. */
    destroyImage: defineSubOperation(imageCollectionContract.destroyImage, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.image.delete({
                where: {
                    id: params.imageId,
                },
            })
        }
    }),

    readCollectionOfImage: defineSubOperation(imageCollectionInternalContract.readCollectionOfImage, {
        read: true,
        operation: async ({ prisma, params }) =>
            (await prisma.image.findUniqueOrThrow({
                where: {
                    id: params.imageId,
                },
                select: {
                    collection: true,
                }
            })).collection
    })
} as const

/**
 * The file is checked before anything is written: its content decides its type, out of the extensions, and a
 * raster image is decoded to make its placeholder, which turns away anything sharp cannot read.
 */
async function checkedUpload(imageFile: File, extensions: readonly ImageExtension[]) {
    const buffer = Buffer.from(await imageFile.arrayBuffer())
    const ext = originalImageStore.storableExtension(buffer, extensions)
    return { buffer, placeholderDataUrl: ext === 'svg' ? null : await placeholderDataUrlOf(buffer) }
}

/** The refusal of one of many files, saying which. */
function namingFile(error: unknown, file: File) {
    if (!(error instanceof ServiceError)) return error
    return new ServiceError(
        error.errorCode,
        error.errors.map(({ path, message }) => ({ path, message: `${file.name}: ${message}` })),
    )
}
