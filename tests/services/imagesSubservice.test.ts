import '@ow-server-only'
import { prisma } from '@/prisma-pn-client-instance'
import logger from '@/lib/logger'
import { imageOperations } from '@/services/images/subservice/operations'
import { processNextImage } from '@/services/images/subservice/processingQueue'
import { cacheImageStore, originalImageStore } from '@/services/images/subservice/imageFiles'
import { fileSystemBackend } from '@/services/store/backends/fileSystem'
import { storeUpkeep } from '@/services/store/constants'
import { allowedExtensions, imageProcessing } from '@/services/images/subservice/constants'
import { visibilityOperations } from '@/services/visibility/operations'
import { committeeLogoCollection } from '@/services/groups/committees/committeeLogoCollection'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { imageLib } from '@/services/images/subservice/lib'
import { forgetOldActs, retryGuardKeptMs } from '@/services/retryGuard'
import { userPrivateSelection } from '@/services/users/constants'
import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import sharp from 'sharp'
import { access, readFile, unlink } from 'fs/promises'
import { join } from 'path'
import type { UserFiltered } from '@/services/users/types'

let collectionId: number

// Minimal valid PNG (1x1 red pixel)
const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0x99, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x03, 0x01, 0x01, 0x00, 0x9c, 0xe3, 0xbf, 0x59, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
    0x44, 0xae, 0x42, 0x60, 0x82
])

function storePath(fsLocation: string): string {
    return join('store', 'images', fsLocation)
}

async function fileExists(fsLocation: string): Promise<boolean> {
    try {
        await access(storePath(fsLocation))
        return true
    } catch {
        return false
    }
}

async function createTestCollection(): Promise<number> {
    const visibilityAdmin = await visibilityOperations.create.internalCall({ prisma })
    const visibilityRegular = await visibilityOperations.create.internalCall({ prisma })

    const collection = await prisma.imageCollection.create({
        data: {
            name: `Image Subservice Test Collection ${Date.now()}`,
            description: 'Test collection',
            visibilityAdminId: visibilityAdmin.id,
            visibilityRegularId: visibilityRegular.id,
        },
    })
    return collection.id
}

/**
 * Uploads a raster image and runs the variant processing the background worker would otherwise
 * do, so the image ends up with every file it can have in the store.
 */
async function uploadAndProcessImage(imageName: string, content: Buffer<ArrayBuffer> = pngBuffer) {
    const imageFile = new File([content], 'test.png', { type: 'image/png' })
    const uploaded = await imageOperations.uploadImage.internalCall({
        prisma,
        params: { collectionId, uploadAsStandardImage: null, allowedExtensions },
        data: {
            imageFile,
            imageName,
            imageAlt: `${imageName} alt text`,
            imageLicenseId: undefined,
            imageCredit: undefined,
        },
    })

    const processing = await imageOperations.processImageVariants.internalCall({
        prisma,
        params: { imageId: uploaded.id },
    })
    expect(processing.success).toBe(true)

    const { processedFiles, ...image } = await prisma.image.findUniqueOrThrow({
        where: { id: uploaded.id },
        include: { processedFiles: true },
    })
    if (!processedFiles?.fsLocationJpeg) throw new Error('Image variants were not processed')

    return {
        ...image,
        processedFiles,
        fsLocationJpeg: processedFiles.fsLocationJpeg,
        // The 1x1 test fixture is narrower than every tier above tiny. Those tiers get skipped
        // and come back null here. See createRasterVariants.
        allFsLocations: [
            image.fsLocationOriginal,
            processedFiles.fsLocationMicroSize,
            processedFiles.fsLocationTinySize,
            processedFiles.fsLocationSmallSize,
            processedFiles.fsLocationMediumSize,
            processedFiles.fsLocationLargeSize,
            processedFiles.fsLocationHugeSize,
            processedFiles.fsLocationJpeg,
        ].filter((fsLocation): fsLocation is string => fsLocation !== null),
    }
}

async function plainPng(width: number, height: number) {
    return await sharp({ create: { width, height, channels: 3, background: '#336699' } }).png().toBuffer()
}

async function expectFilesExist(fsLocations: string[], exists: boolean) {
    const existence = await Promise.all(fsLocations.map(fileExists))
    expect(existence).toEqual(fsLocations.map(() => exists))
}

/**
 * Runs the store's workers for the images as if the given files were made long ago, since a file
 * is only taken for an orphan once it is older than the grace period.
 */
async function runStoreWorkers(fsLocations: string[]) {
    await prisma.storeFile.updateMany({
        where: { name: { in: fsLocations } },
        data: { createdAt: new Date(Date.now() - 2 * storeUpkeep.orphanGraceMs) },
    })
    await originalImageStore.worker.tick(() => undefined)
    await cacheImageStore.worker.tick(() => undefined)
}

beforeEach(async () => {
    collectionId = await createTestCollection()
})

describe('processImageVariants', () => {
    test('skips tiers no wider than the source, keeping only tiny for a 1x1 image', async () => {
        const image = await uploadAndProcessImage('Tiny Source Image')

        expect(image.processedFiles.fsLocationMicroSize).toBeNull()
        expect(image.processedFiles.fsLocationTinySize).not.toBeNull()
        expect(image.processedFiles.fsLocationSmallSize).toBeNull()
        expect(image.processedFiles.fsLocationMediumSize).toBeNull()
        expect(image.processedFiles.fsLocationLargeSize).toBeNull()
        expect(image.processedFiles.fsLocationHugeSize).toBeNull()
    })

    test('records the actual encoded width/height of every produced variant', async () => {
        const image = await uploadAndProcessImage('Tiny Source Image')

        // Fixture is 1x1, so every produced tier stays 1x1. withoutEnlargement never scales up.
        expect(image.processedFiles.widthMicroSize).toBeNull()
        expect(image.processedFiles.heightMicroSize).toBeNull()
        expect(image.processedFiles.widthTinySize).toBe(1)
        expect(image.processedFiles.heightTinySize).toBe(1)
        expect(image.processedFiles.widthSmallSize).toBeNull()
        expect(image.processedFiles.heightSmallSize).toBeNull()
        expect(image.processedFiles.widthMediumSize).toBeNull()
        expect(image.processedFiles.heightMediumSize).toBeNull()
        expect(image.processedFiles.widthLargeSize).toBeNull()
        expect(image.processedFiles.heightLargeSize).toBeNull()
        expect(image.processedFiles.widthHugeSize).toBeNull()
        expect(image.processedFiles.heightHugeSize).toBeNull()
    })

    test('serving a skipped tier falls back to the largest tier that was actually produced', async () => {
        const image = await uploadAndProcessImage('Tiny Source Image')

        const hugeSource = imageLib.sourceForResolution(image, 'HUGE')
        const largeSource = imageLib.sourceForResolution(image, 'LARGE')
        const tinySource = imageLib.sourceForResolution(image, 'TINY')
        const microSource = imageLib.sourceForResolution(image, 'MICRO')

        expect(hugeSource).toBe(`/store/images/${image.processedFiles.fsLocationTinySize}`)
        expect(largeSource).toBe(`/store/images/${image.processedFiles.fsLocationTinySize}`)
        expect(tinySource).toBe(`/store/images/${image.processedFiles.fsLocationTinySize}`)
        // micro is smaller than tiny, so a missing micro falls back up to tiny instead of down.
        expect(microSource).toBe(`/store/images/${image.processedFiles.fsLocationTinySize}`)
    })

    test('a store outage costs no attempt, but a missing original does', async () => {
        const { id } = await uploadAndProcessImage('Unprocessed Image')
        await prisma.processedImageFiles.delete({ where: { imageId: id } })
        const attempts = async () => (await prisma.image.findUniqueOrThrow({ where: { id } })).processingAttempts
        // The worker counts an attempt when it claims an image, before processing it.
        const processClaimed = async () => {
            await prisma.image.update({ where: { id }, data: { processingAttempts: { increment: 1 } } })
            return await imageOperations.processImageVariants.internalCall({ prisma, params: { imageId: id } })
        }
        const read = jest.spyOn(fileSystemBackend, 'read')
        const write = jest.spyOn(fileSystemBackend, 'write')

        read.mockRejectedValueOnce(new Error('The store did not answer'))
        const unreadable = await processClaimed()
        expect(unreadable.success).toBe(false)
        expect(await attempts()).toBe(0)

        write.mockRejectedValueOnce(new Error('The store did not answer'))
        const unwritable = await processClaimed()
        expect(unwritable.success).toBe(false)
        expect(await attempts()).toBe(0)

        read.mockResolvedValueOnce(null)
        const missing = await processClaimed()
        expect(missing.success).toBe(false)
        expect(await attempts()).toBe(1)

        read.mockRestore()
        write.mockRestore()
    })
})

describe('the image worker', () => {
    // The fixtures of the test database wait to be processed too.
    beforeEach(async () => {
        await prisma.image.updateMany({ data: { processingAttempts: 1000 } })
    })

    const upload = async (
        content: Buffer<ArrayBuffer> | string,
        type = 'image/png',
    ) => await imageOperations.uploadImage.internalCall({
        prisma,
        params: { collectionId, uploadAsStandardImage: null, allowedExtensions },
        data: {
            imageFile: new File([content], 'test', { type }),
            imageName: 'Worked Image',
            imageAlt: 'Worked alt text',
            imageLicenseId: undefined,
            imageCredit: undefined,
        },
    })
    const read = async (id: number) => await prisma.image.findUniqueOrThrow({
        where: { id },
        include: { processedFiles: true },
    })
    const jpegOf = async (id: number) => {
        const { processedFiles } = await read(id)
        if (!processedFiles?.fsLocationJpeg) throw new Error('The image has no jpeg')
        const content = await readFile(storePath(processedFiles.fsLocationJpeg))
        const { format, width, height, exif, icc, xmp, iptc } = await sharp(content).metadata()
        expect({ width: processedFiles.widthJpeg, height: processedFiles.heightJpeg }).toEqual({ width, height })
        const { data, info } = await sharp(content).raw().toBuffer({ resolveWithObject: true })
        const pixel = (x: number, y: number) => {
            const at = (y * info.width + x) * info.channels
            return Array.from(data.subarray(at, at + 3))
        }
        return { format, width, height, pixel, metadata: { exif, icc, xmp, iptc } }
    }
    /** The width of each avif the image has. What is recorded of an avif is seen to be true of its file. */
    const avifsOf = async (id: number) => {
        const { processedFiles: files } = await read(id)
        if (!files) throw new Error('The image has no processed files')
        const recorded = {
            micro: [files.fsLocationMicroSize, files.widthMicroSize, files.heightMicroSize],
            tiny: [files.fsLocationTinySize, files.widthTinySize, files.heightTinySize],
            small: [files.fsLocationSmallSize, files.widthSmallSize, files.heightSmallSize],
            medium: [files.fsLocationMediumSize, files.widthMediumSize, files.heightMediumSize],
            large: [files.fsLocationLargeSize, files.widthLargeSize, files.heightLargeSize],
            huge: [files.fsLocationHugeSize, files.widthHugeSize, files.heightHugeSize],
        } satisfies Record<string, [string | null, number | null, number | null]>
        const made: [string, number][] = []
        for (const [size, [name, width, height]] of Object.entries(recorded)) {
            const file = name === null ? null : await sharp(await readFile(storePath(name))).metadata()
            expect({ size, width, height }).toEqual({ size, width: file?.width ?? null, height: file?.height ?? null })
            if (file) made.push([size, file.width])
        }
        return Object.fromEntries(made)
    }
    /** Lets the worker claim the image again without waiting for its claim to go stale. */
    const staleClaim = async (id: number) => await prisma.image.update({
        where: { id },
        data: { processingStartedAt: new Date(Date.now() - 2 * imageProcessing.staleClaimMinutes * 60 * 1000) },
    })
    /** Makes the image one of those processed before there was a jpeg. */
    const takeJpeg = async (id: number) => {
        await prisma.processedImageFiles.update({
            where: { imageId: id },
            data: { fsLocationJpeg: null, widthJpeg: null, heightJpeg: null },
        })
        await staleClaim(id)
    }

    test('gives a new image every size and a jpeg', async () => {
        const { id } = await upload(await plainPng(2000, 1000))

        expect(await processNextImage()).toBe(true)

        const { processedFiles } = await read(id)
        expect(processedFiles).toMatchObject({
            widthMicroSize: 160,
            widthTinySize: 320,
            widthSmallSize: 640,
            widthMediumSize: 960,
            widthLargeSize: 1280,
            widthHugeSize: 1920,
        })
        expect(await jpegOf(id)).toMatchObject({ format: 'jpeg', width: 1200, height: 600 })
        await staleClaim(id)
        expect(await processNextImage()).toBe(false)
    })

    test.each([
        [1, { tiny: 1 }],
        [160, { tiny: 160 }],
        [161, { micro: 160, tiny: 161 }],
        [320, { micro: 160, tiny: 320 }],
        [321, { micro: 160, tiny: 320, small: 321 }],
        [640, { micro: 160, tiny: 320, small: 640 }],
        [641, { micro: 160, tiny: 320, small: 640, medium: 641 }],
        [960, { micro: 160, tiny: 320, small: 640, medium: 960 }],
        [961, { micro: 160, tiny: 320, small: 640, medium: 960, large: 961 }],
        [1280, { micro: 160, tiny: 320, small: 640, medium: 960, large: 1280 }],
        [1281, { micro: 160, tiny: 320, small: 640, medium: 960, large: 1280, huge: 1281 }],
        [1920, { micro: 160, tiny: 320, small: 640, medium: 960, large: 1280, huge: 1920 }],
        [1921, { micro: 160, tiny: 320, small: 640, medium: 960, large: 1280, huge: 1920 }],
    ])('makes each size of an image %i wide that gives a width of its own', async (width, sizes) => {
        const { id } = await upload(await plainPng(width, 64))

        expect(await processNextImage()).toBe(true)

        expect(await avifsOf(id)).toEqual(sizes)
    })

    test('gives a small image tiny and a jpeg of its own size, and does not claim it again', async () => {
        const { id } = await upload(await plainPng(100, 50))

        expect(await processNextImage()).toBe(true)

        const { processedFiles } = await read(id)
        expect(processedFiles).toMatchObject({ widthTinySize: 100, fsLocationSmallSize: null, fsLocationHugeSize: null })
        expect(await jpegOf(id)).toMatchObject({ format: 'jpeg', width: 100, height: 50 })
        await staleClaim(id)
        expect(await processNextImage()).toBe(false)
    })

    test('gives an image that lacks only its jpeg the jpeg alone', async () => {
        const { id } = await upload(await plainPng(700, 350))
        await processNextImage()
        await takeJpeg(id)
        const before = (await read(id)).processedFiles
        if (!before?.fsLocationSmallSize) throw new Error('The image has no small size')
        const avifs = [before.fsLocationTinySize, before.fsLocationSmallSize]
        const contents = async () => await Promise.all(avifs.map(name => readFile(storePath(name))))
        const contentsBefore = await contents()
        const filesBefore = await prisma.storeFile.count()

        expect(await processNextImage()).toBe(true)

        const after = (await read(id)).processedFiles
        expect(after).toEqual({ ...before, fsLocationJpeg: expect.any(String), widthJpeg: 700, heightJpeg: 350 })
        expect(await contents()).toEqual(contentsBefore)
        expect(await prisma.storeFile.count()).toBe(filesBefore + 1)
    })

    test('makes the jpeg of an image that took every attempt to get its sizes', async () => {
        const { id } = await upload(pngBuffer)
        await processNextImage()
        await takeJpeg(id)
        await prisma.image.update({ where: { id }, data: { processingAttempts: imageProcessing.maxAttempts } })

        expect(await processNextImage()).toBe(true)
        expect((await jpegOf(id)).format).toBe('jpeg')
    })

    test('takes an image with nothing to show before one that lacks only its jpeg', async () => {
        const older = await upload(pngBuffer)
        await processNextImage()
        await takeJpeg(older.id)
        const newer = await upload(pngBuffer)

        await processNextImage()
        expect((await read(newer.id)).processedFiles).not.toBeNull()
        expect((await read(older.id)).processedFiles?.fsLocationJpeg).toBeNull()
    })

    test('never claims an svg', async () => {
        const { id } = await upload('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'image/svg+xml')

        expect(await processNextImage()).toBe(false)
        expect(await read(id)).toMatchObject({ processedFiles: null, processingAttempts: 0 })
    })

    test('counts an attempt for a jpeg that fails, tries it again, and gives it up in the end', async () => {
        const { id } = await upload(pngBuffer)
        await processNextImage()
        await takeJpeg(id)
        const storeRead = jest.spyOn(fileSystemBackend, 'read')

        storeRead.mockResolvedValueOnce(null)
        await processNextImage()
        expect(await read(id)).toMatchObject({ processingAttempts: 2, processedFiles: { fsLocationJpeg: null } })
        expect((await read(id)).processingError).not.toBeNull()
        // The claim of a failed attempt stands until it is stale.
        expect(await processNextImage()).toBe(false)

        await staleClaim(id)
        storeRead.mockRejectedValueOnce(new Error('The store did not answer'))
        await processNextImage()
        expect((await read(id)).processingAttempts).toBe(2)

        await prisma.image.update({ where: { id }, data: { processingAttempts: imageProcessing.maxAttemptsForJpeg } })
        await staleClaim(id)
        expect(await processNextImage()).toBe(false)

        await prisma.image.update({ where: { id }, data: { processingAttempts: 2 } })
        expect(await processNextImage()).toBe(true)
        expect((await jpegOf(id)).format).toBe('jpeg')
        storeRead.mockRestore()
    })

    test('gives up an image with no sizes at the attempts of the sizes', async () => {
        const { id } = await upload(pngBuffer)
        await prisma.image.update({ where: { id }, data: { processingAttempts: imageProcessing.maxAttempts } })

        expect(await processNextImage()).toBe(false)
    })

    test('keeps the sizes of a new image whose jpeg fails', async () => {
        const { id } = await upload(pngBuffer)
        const write = fileSystemBackend.write
        const failing = jest.spyOn(fileSystemBackend, 'write').mockImplementation(async (key, content) => {
            if (key.endsWith('.jpeg')) throw new Error('The store did not answer')
            await write(key, content)
        })

        await processNextImage()
        failing.mockRestore()

        const { processedFiles } = await read(id)
        expect(processedFiles).toMatchObject({ fsLocationTinySize: expect.any(String), fsLocationJpeg: null })
    })

    test('does not write the jpeg of a file that was replaced meanwhile into the row of the new one', async () => {
        const { id } = await upload(pngBuffer)
        await processNextImage()
        await takeJpeg(id)
        const write = fileSystemBackend.write
        const replacing = jest.spyOn(fileSystemBackend, 'write').mockImplementationOnce(async (key, content) => {
            await write(key, content)
            const { id: rowId, ...row } = await prisma.processedImageFiles.delete({ where: { imageId: id } })
            await prisma.processedImageFiles.create({ data: { ...row, id: rowId + 1000 } })
        })

        await processNextImage()
        replacing.mockRestore()

        expect((await read(id)).processedFiles?.fsLocationJpeg).toBeNull()
    })

    test('does not hold it against an image that its file is replaced while the jpeg is made', async () => {
        const { id } = await upload(await plainPng(20, 10))
        await processNextImage()
        await takeJpeg(id)
        const write = fileSystemBackend.write
        const replacing = jest.spyOn(fileSystemBackend, 'write').mockImplementationOnce(async (key, content) => {
            await write(key, content)
            await imageOperations.replaceImageFile.internalCall({
                prisma,
                params: { imageId: id, allowedExtensions },
                data: { imageFile: new File([await plainPng(40, 30)], 'new.png', { type: 'image/png' }) },
            })
        })
        const error = jest.spyOn(logger, 'error')

        await processNextImage()
        replacing.mockRestore()

        expect(error).not.toHaveBeenCalled()
        error.mockRestore()
        expect(await read(id)).toMatchObject({ processedFiles: null, processingAttempts: 0, processingError: null })

        expect(await processNextImage()).toBe(true)
        expect(await jpegOf(id)).toMatchObject({ width: 40, height: 30 })
    })

    test('keeps nothing of what a photo tells beside its picture, such as where it was taken', async () => {
        const photo = await sharp({ create: { width: 20, height: 10, channels: 3, background: '#336699' } })
            .withExif({ IFD0: { Copyright: 'Someone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '63/1 25/1 0/1' } })
            .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"></x:xmpmeta>')
            .withIccProfile('p3')
            .jpeg()
            .toBuffer()
        expect(await sharp(photo).metadata()).toMatchObject({
            exif: expect.any(Buffer),
            xmp: expect.any(Buffer),
            icc: expect.any(Buffer),
        })
        const { id } = await upload(Buffer.from(photo), 'image/jpeg')

        await processNextImage()

        expect((await jpegOf(id)).metadata).toEqual({ exif: undefined, icc: undefined, xmp: undefined, iptc: undefined })
    })

    test('lays a transparent image on white, and turns one the way its exif says', async () => {
        const transparent = await upload(await sharp({
            create: { width: 20, height: 10, channels: 4, background: 'transparent' },
        }).png().toBuffer())
        await processNextImage()
        expect((await jpegOf(transparent.id)).pixel(5, 5)).toEqual([255, 255, 255])

        const onItsSide = await upload(
            await sharp({ create: { width: 200, height: 100, channels: 3, background: '#336699' } })
                .withMetadata({ orientation: 6 }).jpeg().toBuffer(),
            'image/jpeg',
        )
        await processNextImage()
        expect(await jpegOf(onItsSide.id)).toMatchObject({ width: 100, height: 200 })
    })
})

describe('imageLib.srcSetFor', () => {
    test('lists one url/width entry per populated tier, smallest first', async () => {
        const image = await uploadAndProcessImage('Tiny Source Image')

        // Only tiny is populated for this 1x1 fixture. See processImageVariants describe block.
        expect(imageLib.srcSetFor(image)).toBe(`/store/images/${image.processedFiles.fsLocationTinySize} 1w`)
    })

    test('is undefined for an image whose variants were never processed', async () => {
        const imageFile = new File([pngBuffer], 'test.png', { type: 'image/png' })
        const image = await imageOperations.uploadImage.internalCall({
            prisma,
            params: { collectionId, uploadAsStandardImage: null, allowedExtensions },
            data: {
                imageFile,
                imageName: 'Unprocessed Image',
                imageAlt: 'Unprocessed alt text',
                imageLicenseId: undefined,
                imageCredit: undefined,
            },
        })

        expect(imageLib.srcSetFor(image)).toBeUndefined()
    })
})

describe('destroyCollection', () => {
    test('leaves every image file as an orphan, which the store workers destroy', async () => {
        const image1 = await uploadAndProcessImage('Test Image 1')
        const image2 = await uploadAndProcessImage('Test Image 2')
        const allFsLocations = [...image1.allFsLocations, ...image2.allFsLocations]

        await expectFilesExist(allFsLocations, true)

        await imageOperations.destroyCollection.internalCall({
            prisma,
            params: { collectionId },
        })

        expect(await prisma.imageCollection.findUnique({ where: { id: collectionId } })).toBeNull()
        await expectFilesExist(allFsLocations, true)

        await runStoreWorkers(allFsLocations)

        await expectFilesExist(allFsLocations, false)
        expect(await prisma.storeFile.count({ where: { name: { in: allFsLocations } } })).toBe(0)
    })

    test('handles gracefully when some files are already missing', async () => {
        const image = await uploadAndProcessImage('Test Image')

        // Manually delete one variant to simulate a missing file
        await unlink(storePath(image.processedFiles.fsLocationTinySize))

        await expect(imageOperations.destroyCollection.internalCall({
            prisma,
            params: { collectionId },
        })).resolves.not.toThrow()

        expect(await prisma.imageCollection.findUnique({ where: { id: collectionId } })).toBeNull()
        await runStoreWorkers(image.allFsLocations)
        await expectFilesExist(image.allFsLocations, false)
        expect(await prisma.storeFile.count({ where: { name: { in: image.allFsLocations } } })).toBe(0)
    })

    test('leaves the original of an image whose variants were never processed as an orphan too', async () => {
        const imageFile = new File([pngBuffer], 'test.png', { type: 'image/png' })
        const image = await imageOperations.uploadImage.internalCall({
            prisma,
            params: { collectionId, uploadAsStandardImage: null, allowedExtensions },
            data: {
                imageFile,
                imageName: 'Unprocessed Image',
                imageAlt: 'Unprocessed alt text',
                imageLicenseId: undefined,
                imageCredit: undefined,
            },
        })
        expect(image.processedFiles).toBeNull()
        expect(await fileExists(image.fsLocationOriginal)).toBe(true)

        await imageOperations.destroyCollection.internalCall({
            prisma,
            params: { collectionId },
        })
        await runStoreWorkers([image.fsLocationOriginal])

        expect(await fileExists(image.fsLocationOriginal)).toBe(false)
    })

    test('refuses, keeping the collection, when one of its images is used as a flair', async () => {
        const image = await uploadAndProcessImage('Flair Image')
        // The seeded flairs take their ranks explicitly, so the rank sequence cannot be trusted here.
        const highestRank = await prisma.flair.aggregate({ _max: { rank: true } })
        await prisma.flair.create({
            data: { name: 'Test flair', imageId: image.id, rank: (highestRank._max.rank ?? 0) + 1 },
        })

        await expect(imageOperations.destroyCollection.internalCall({
            prisma,
            params: { collectionId },
        })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })

        expect(await prisma.imageCollection.findUnique({ where: { id: collectionId } })).not.toBeNull()
        await runStoreWorkers(image.allFsLocations)
        await expectFilesExist(image.allFsLocations, true)
    })
})

describe('a lost variant', () => {
    test('has its image processed again when it is the jpeg', async () => {
        const image = await uploadAndProcessImage('Lost Jpeg Image')
        await unlink(storePath(image.fsLocationJpeg))

        await cacheImageStore.worker.tick(() => undefined)

        expect(await prisma.processedImageFiles.findUnique({ where: { imageId: image.id } })).toBeNull()
    })

    test('has its image processed again by the worker of the variants', async () => {
        const image = await uploadAndProcessImage('Lost Variant Image')
        await unlink(storePath(image.processedFiles.fsLocationTinySize))

        await cacheImageStore.worker.tick(() => undefined)

        const waiting = await prisma.image.findUniqueOrThrow({
            where: { id: image.id },
            include: { processedFiles: true },
        })
        expect(waiting.processedFiles).toBeNull()
        expect(waiting.processingAttempts).toBe(0)
        expect(waiting.processingStartedAt).toBeNull()
        // The blur placeholder stands in until the variants are back.
        expect(imageLib.sourceForResolution(waiting, 'TINY')).toBe(image.placeholderDataUrl)

        const processing = await imageOperations.processImageVariants.internalCall({
            prisma,
            params: { imageId: image.id },
        })
        expect(processing.success).toBe(true)
        const { fsLocationTinySize } = await prisma.processedImageFiles.findUniqueOrThrow({ where: { imageId: image.id } })
        expect(fsLocationTinySize).not.toBe(image.processedFiles.fsLocationTinySize)
        expect(await fileExists(fsLocationTinySize)).toBe(true)

        // What is left of the old variants goes as orphans.
        const oldVariants = image.allFsLocations.filter(fsLocation => fsLocation !== image.fsLocationOriginal)
        await runStoreWorkers(oldVariants)
        expect(await prisma.storeFile.count({ where: { name: { in: oldVariants } } })).toBe(0)
        expect(await fileExists(image.fsLocationOriginal)).toBe(true)
    })

    test.each([
        'fsLocationMicroSize',
        'fsLocationTinySize',
        'fsLocationSmallSize',
        'fsLocationMediumSize',
        'fsLocationLargeSize',
        'fsLocationHugeSize',
        'fsLocationJpeg',
    ] as const)('has its image processed again when it is %s', async column => {
        const { id, processedFiles } = await uploadAndProcessImage('Wide Image', await plainPng(1921, 64))
        const lost = processedFiles[column]
        if (!lost) throw new Error(`A wide image has no ${column}`)
        await unlink(storePath(lost))

        await cacheImageStore.worker.tick(() => undefined)

        expect(await prisma.processedImageFiles.findUnique({ where: { imageId: id } })).toBeNull()
    })

    test('is not found in an image that has every size, and none of them is an orphan', async () => {
        const image = await uploadAndProcessImage('Wide Image', await plainPng(1921, 64))
        const error = jest.spyOn(logger, 'error')

        await runStoreWorkers(image.allFsLocations)

        // Such as of a variant that is not among the owners of the store.
        expect(error).not.toHaveBeenCalled()
        error.mockRestore()
        expect(image.allFsLocations).toHaveLength(8)
        await expectFilesExist(image.allFsLocations, true)
        expect(await prisma.processedImageFiles.findUnique({ where: { imageId: image.id } })).toEqual(image.processedFiles)
    })

    test('leaves an image alone while every variant is there', async () => {
        const image = await uploadAndProcessImage('Whole Image')
        const error = jest.spyOn(logger, 'error')

        await cacheImageStore.worker.tick(() => undefined)

        // Such as of a variant that is not among the owners of the store.
        expect(error).not.toHaveBeenCalled()
        error.mockRestore()
        const { fsLocationTinySize } = await prisma.processedImageFiles.findUniqueOrThrow({ where: { imageId: image.id } })
        expect(fsLocationTinySize).toBe(image.processedFiles.fsLocationTinySize)
    })
})

describe('destroyImage', () => {
    test('deletes the image, and its files go once the store workers have run', async () => {
        const image = await uploadAndProcessImage('Deleted Image')

        await imageOperations.destroyImage.internalCall({ prisma, params: { imageId: image.id } })
        await expectFilesExist(image.allFsLocations, true)

        await runStoreWorkers(image.allFsLocations)
        await expectFilesExist(image.allFsLocations, false)
    })
})

describe('replaceImageFile', () => {
    test('swaps the original, and the old files go once the store workers have run', async () => {
        const image = await uploadAndProcessImage('Replaced Image')
        const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'new.svg', { type: 'image/svg+xml' })

        const { replaced } = await imageOperations.replaceImageFile.internalCall({
            prisma,
            params: { imageId: image.id, allowedExtensions },
            data: { imageFile: svg },
        })
        expect(replaced).toBe(true)
        const { fsLocationOriginal } = await prisma.image.findUniqueOrThrow({ where: { id: image.id } })
        expect(fsLocationOriginal).not.toBe(image.fsLocationOriginal)

        await runStoreWorkers([...image.allFsLocations, fsLocationOriginal])
        await expectFilesExist(image.allFsLocations, false)
        expect(await fileExists(fsLocationOriginal)).toBe(true)
    })
})

describe('the upload of a special collection', () => {
    test('takes the extensions its owner gave alone, and makes no standard image', async () => {
        const logos = await committeeLogoCollection.internal.read.internalCall({ prisma })
        const png = new File([pngBuffer], 'logo.png', { type: 'image/png' })
        const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'logo.svg', { type: 'image/svg+xml' })

        await expect(committeeLogoCollection.internal.uploadImage.internalCall({
            prisma,
            data: { imageFile: png, imageAlt: 'Et logo' },
        })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        expect(await prisma.image.count({ where: { collectionId: logos.id } })).toBe(logos.numberOfImages)

        const image = await committeeLogoCollection.internal.uploadImage.internalCall({
            prisma,
            data: { imageFile: svg, imageAlt: 'Et logo' },
        })
        expect(image).toMatchObject({ collectionId: logos.id, type: 'SVG', standardImage: null })
    })
})

describe('the upload of many images to a collection', () => {
    test('makes an image of each file, named for it, and no standard image', async () => {
        const imageFiles = ['første', 'andre'].map(name => new File([pngBuffer], `${name}.png`, { type: 'image/png' }))

        await dynamicImageOperations.imageCollection.uploadManyImages({
            params: { collectionId },
            data: { imageFiles, useFileName: true },
            session: testSession({ permissions: ['IMAGE_ADMIN'] }),
        })

        const images = await prisma.image.findMany({ where: { collectionId }, orderBy: { id: 'asc' } })
        expect(images.map(({ name, alt, standardImage }) => ({ name, alt, standardImage }))).toEqual([
            { name: 'første', alt: 'første', standardImage: null },
            { name: 'andre', alt: 'andre', standardImage: null },
        ])
    })

    test('gives each the credit and the license, and shows the first as the cover', async () => {
        const license = await prisma.license.create({ data: { name: 'Lisens for mange', link: 'https://lisens.test' } })
        const collection = await prisma.imageCollection.findUniqueOrThrow({ where: { id: collectionId } })

        await uploadMany(['første', 'andre'].map(pngFile), { imageCredit: 'Foto', imageLicenseId: license.id })

        const images = await prisma.image.findMany({ where: { collectionId }, include: { license: true } })
        expect(images.map(image => [image.credit, image.license?.id])).toEqual([['Foto', license.id], ['Foto', license.id]])
        expect(await dynamicImageOperations.readCollection.internalCall({
            params: { collectionName: collection.name },
        })).toMatchObject({ coverImage: { name: 'første' }, numberOfImages: 2 })
    })

    test.each([
        { refused: 'is no image', content: Buffer.from('ikke et bilde'), message: /^skadet\.png: Filtypen må være en av/ },
        { refused: 'cannot be read', content: pngBuffer.subarray(0, 40), message: /^skadet\.png: Bildet kunne ikke leses/ },
    ])('saves and stores nothing when one of them $refused, so each is saved once when sent again', async ({
        content, message,
    }) => {
        const damaged = new File([content], 'skadet.png', { type: 'image/png' })
        const storedBefore = await prisma.storeFile.count()

        const refusal = await uploadMany([pngFile('første'), damaged, pngFile('andre')]).catch((error: unknown) => error)
        expect(await prisma.image.count({ where: { collectionId } })).toBe(0)
        expect(await prisma.storeFile.count()).toBe(storedBefore)
        expect(refusal).toMatchObject({ errors: [{ message: expect.stringMatching(message) }] })

        await uploadMany([pngFile('første'), pngFile('andre')])
        const images = await prisma.image.findMany({ where: { collectionId }, orderBy: { id: 'asc' } })
        expect(images.map(({ name }) => name)).toEqual(['første', 'andre'])
    })

    const tooLong = 'Navnet kan være høyst 50 tegn. Gi filen et kortere navn, eller slå av «Bruk filnavn som navn».'
    test.each([
        { name: 'b', useFileName: false, message: 'b.png: Navnet må være minst 2 tegn' },
        { name: 'x'.repeat(51), useFileName: true, message: `${'x'.repeat(51)}.png: ${tooLong}` },
        { name: 'x'.repeat(101), useFileName: true, message: `${'x'.repeat(101)}.png: ${tooLong}` },
        { name: 'x'.repeat(101), useFileName: false, message: `${'x'.repeat(101)}.png: Navnet kan være høyst 100 tegn` },
    ])('saves nothing and says which when the name of one of them is refused: $message', async ({
        name, useFileName, message,
    }) => {
        const refusal = await uploadMany([pngFile('første'), pngFile(name)], { useFileName })
            .catch((error: unknown) => error)
        expect(await prisma.image.count({ where: { collectionId } })).toBe(0)
        expect(refusal).toMatchObject({
            parseError: { error: { issues: [{ path: ['imageFiles', 1], message }] } },
        })
    })

    test.each([
        ['photo.png', 'photo'],
        ['ab.c.d.png', 'ab.c.d'],
        ['a.b.c.png', 'a.b.c'],
        ['a..png', 'a.'],
        ['photo', 'photo'],
        ['photo.', 'photo'],
        ['Blåtur på fjellet 12.05.26.png', 'Blåtur på fjellet 12.05.26'],
        [`${'x'.repeat(48)}.x.png`, `${'x'.repeat(48)}.x`],
    ])('calls the image of the file «%s» «%s»', async (fileName, name) => {
        await uploadMany([new File([pngBuffer], fileName, { type: 'image/png' })])
        expect(await prisma.image.findFirst({ where: { collectionId } })).toMatchObject({ name, alt: name })
    })

    test.each(['.png', 'a.png'])('refuses the name of the file «%s» as too short', async fileName => {
        await expect(uploadMany([new File([pngBuffer], fileName, { type: 'image/png' })])).rejects.toMatchObject({
            parseError: { error: { issues: [{ message: `${fileName}: Navnet må være minst 2 tegn` }] } },
        })
    })

    test('takes a name too long to be shown when the images are not named for their files', async () => {
        await uploadMany([pngFile('x'.repeat(51))], { useFileName: false })
        expect(await prisma.image.count({ where: { collectionId } })).toBe(1)
    })

    test('stores nothing when the license of a later one does not exist', async () => {
        const storedBefore = await prisma.storeFile.count()
        await expect(imageOperations.storeImages.internalCall({
            params: { allowedExtensions, refusalNamesFile: true },
            data: {
                images: [
                    { imageFile: pngFile('første'), imageAlt: 'første' },
                    { imageFile: pngFile('andre'), imageAlt: 'andre', imageLicenseId: 2_000_000_000 },
                ],
            },
        })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        expect(await prisma.image.count({ where: { collectionId } })).toBe(0)
        expect(await prisma.storeFile.count()).toBe(storedBefore)
    })

    let uploader: UserFiltered

    beforeAll(async () => {
        const { id } = await insertTestUser('imageuploader')
        uploader = await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
    })

    test('saves a part once however often it is sent under its key, also after its answer was lost', async () => {
        const part = [pngFile('første'), pngFile('andre')]
        const storedBefore = await prisma.storeFile.count()
        const send = () => sentUnder('part-of-a-sending', part)

        expect([await send(), await send(), await send()]).toEqual([{ imageCount: 2 }, { imageCount: 2 }, { imageCount: 2 }])
        expect(await prisma.image.count({ where: { collectionId } })).toBe(2)
        expect(await prisma.storeFile.count()).toBe(storedBefore + 2)
    })

    test('saves a single image once under its key, with its fields, also after its answer was lost', async () => {
        const license = await prisma.license.create({ data: { name: 'Lisens for ett', link: 'https://ett.test' } })
        const imageFile = pngFile('første')
        const storedBefore = await prisma.storeFile.count()
        const send = () => dynamicImageOperations.imageCollection.uploadImage<'UNSAFE'>({
            params: { collectionId },
            data: { imageFile, imageName: 'Kaka', imageAlt: 'En kake', imageCredit: '', imageLicenseId: license.id },
            session: testSession({ user: uploader, permissions: ['IMAGE_ADMIN'] }),
            retryKey: 'a-single-image-sent',
        })

        expect([await send(), await send()]).toEqual([{ imageCount: 1 }, { imageCount: 1 }])
        expect(await prisma.image.findMany({ where: { collectionId } })).toMatchObject([{
            name: 'Kaka', alt: 'En kake', credit: '', licenseName: license.name, standardImage: null, type: 'RASTER',
        }])
        expect(await prisma.storeFile.count()).toBe(storedBefore + 1)
    })

    test('refuses a single image that cannot be read without naming its file, which the form shows', async () => {
        const refusal = await dynamicImageOperations.imageCollection.uploadImage({
            params: { collectionId },
            data: { imageFile: new File(['tekst'], 'skadet.png', { type: 'image/png' }), imageAlt: 'Skadet' },
            session: testSession({ permissions: ['IMAGE_ADMIN'] }),
        }).catch((error: unknown) => error)
        expect(refusal).toMatchObject({ errors: [{ message: expect.not.stringContaining('skadet.png') }] })
    })

    test('saves another part of files with the same names under its own key', async () => {
        await sentUnder('the-first-of-two-parts', [pngFile('første')])
        await sentUnder('the-second-of-two-parts', [pngFile('første')])
        expect(await prisma.image.count({ where: { collectionId } })).toBe(2)
    })

    test.each([
        { other: 'name', file: () => pngFile('andre') },
        { other: 'size', file: () => new File([pngBuffer, 'mer'], 'første.png', { type: 'image/png' }) },
        { other: 'type', file: () => new File([pngBuffer], 'første.png', { type: 'image/jpeg' }) },
    ])('refuses a file of another $other under the key of a saved part, and stores nothing', async ({ other, file }) => {
        const key = `held-to-the-files-${other}`
        await sentUnder(key, [pngFile('første')])
        const storedBefore = await prisma.storeFile.count()

        await expect(sentUnder(key, [file()])).rejects.toMatchObject({ errorCode: 'DUPLICATE' })
        expect(await prisma.image.count({ where: { collectionId } })).toBe(1)
        expect(await prisma.storeFile.count()).toBe(storedBefore)
    })

    test('judges a refused part again under its key, and keeps the success and not the refusal', async () => {
        const part = [pngFile('første')]
        const missing = 2_000_000_001
        await expect(sentUnder('refused-then-saved', part, missing)).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        await prisma.license.create({ data: { id: missing, name: 'Kommer senere', link: '/lisens' } })

        await sentUnder('refused-then-saved', part, missing)
        await prisma.image.updateMany({ where: { collectionId }, data: { licenseName: null, licenseLink: null } })
        await prisma.license.delete({ where: { id: missing } })
        expect(await sentUnder('refused-then-saved', part, missing)).toEqual({ imageCount: 1 })
        expect(await prisma.image.count({ where: { collectionId } })).toBe(1)
    })

    test('saves a part again once its key is forgotten', async () => {
        const part = [pngFile('første')]
        await sentUnder('older-than-it-is-kept', part)
        await prisma.retryGuard.updateMany({
            where: { key: 'older-than-it-is-kept' },
            data: { createdAt: new Date(Date.now() - retryGuardKeptMs - 1000) },
        })
        await forgetOldActs()

        await sentUnder('older-than-it-is-kept', part)
        expect(await prisma.image.count({ where: { collectionId } })).toBe(2)
    })

    /** Sent as the form sends a part, by one who is signed in, so the guard knows whose key it is. */
    function sentUnder(retryKey: string, imageFiles: File[], imageLicenseId?: number) {
        return dynamicImageOperations.imageCollection.uploadManyImages<'UNSAFE'>({
            params: { collectionId },
            data: { imageFiles, useFileName: true, imageLicenseId },
            session: testSession({ user: uploader, permissions: ['IMAGE_ADMIN'] }),
            retryKey,
        })
    }

    function pngFile(name: string) {
        return new File([pngBuffer], `${name}.png`, { type: 'image/png' })
    }

    function uploadMany(
        imageFiles: File[],
        meta: { imageCredit?: string, imageLicenseId?: number, useFileName?: boolean } = {},
    ) {
        return dynamicImageOperations.imageCollection.uploadManyImages({
            params: { collectionId },
            data: { imageFiles, useFileName: true, ...meta },
            session: testSession({ permissions: ['IMAGE_ADMIN'] }),
        })
    }
})

describe('readPageOfImagesInCollection', () => {
    const pageSize = 2
    const readPage = async (last: { page: number, imageId: number } | null) => (
        await imageOperations.readPageOfImagesInCollection.internalCall({
            params: {
                collectionId,
                paging: {
                    page: last
                        ? { pageSize, page: last.page, cursor: { imageId: last.imageId } }
                        : { pageSize, page: 0, cursor: null },
                    details: undefined,
                },
            },
        })
    ).map(image => image.id)

    test.each([
        { deleted: 'the one before the cursor', index: 0 },
        { deleted: 'the one of the cursor', index: 1 },
        { deleted: 'the one after the cursor', index: 2 },
    ])('gives each image once, in the order they were made, when $deleted is deleted after the first page', async ({
        index,
    }) => {
        const imageIds: number[] = []
        for (const name of ['1', '2', '3', '4', '5']) {
            const { id } = await prisma.image.create({
                data: {
                    name,
                    type: 'RASTER',
                    extOriginal: 'png',
                    alt: name,
                    collection: { connect: { id: collectionId } },
                    originalFile: {
                        create: { name: `page-${collectionId}-${name}.png`, purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' },
                    },
                },
            })
            imageIds.push(id)
        }

        const shown = await readPage(null)
        expect(shown).toEqual(imageIds.slice(0, pageSize))
        await imageOperations.destroyImage.internalCall({ params: { imageId: imageIds[index] } })

        for (let page = 1, last = shown; last.length === pageSize; page++) {
            last = await readPage({ page, imageId: last[last.length - 1] })
            shown.push(...last)
        }
        expect(shown).toEqual(imageIds.filter((_, at) => at < pageSize || at !== index))
    })
})
