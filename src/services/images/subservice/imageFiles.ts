import '@ow-server-only'
import {
    allowedExtensions,
    avifConvertionOptions,
    avifSizesSmallestFirst,
    imageSizes,
    imageVariants,
    jpegVariant,
    maxImageInputPixels,
    tinySize,
    type ImageVariant,
} from './constants'
import { implementStore } from '@/services/store/implement'
import { ServiceError } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import sharp from 'sharp'

// libvips caches the results of operations, but every variant decodes the original anew, so the
// cache is never hit. It kept about 160mb per variant of a 26 megapixel photo, which ran the
// worker past its memory limit.
sharp.cache(false)

/** The files images are uploaded as. An image refers to its own as its original. */
export const originalImageStore = implementStore({
    purpose: 'ORIGINAL_IMAGE',
    allowedExtensions,
    preferredLocation: 'S3',
    owners: ['originalOfImage'],
})

/**
 * The resized variants of the raster images, the jpeg among them. They can be made again from the
 * originals, so they are kept on the store volume, out of the bucket and its limit on objects.
 *
 * An image that has lost a variant loses the record of them all, which is what makes the image
 * worker process it again. The variants it had are orphans from then on.
 */
export const cacheImageStore = implementStore({
    purpose: 'CACHE_IMAGE',
    allowedExtensions: ['avif', 'jpeg'],
    preferredLocation: 'VOLUME',
    owners: imageVariants.map(({ storeOwner }) => storeOwner),
    repairLost: async names => {
        const processedFiles = await prisma.processedImageFiles.findMany({
            where: { OR: imageVariants.map(({ columns }) => ({ [columns.fsLocation]: { in: names } })) },
            select: { imageId: true },
        })
        const imageIds = processedFiles.map(files => files.imageId)
        await prisma.$transaction([
            prisma.processedImageFiles.deleteMany({ where: { imageId: { in: imageIds } } }),
            prisma.image.updateMany({
                where: { id: { in: imageIds } },
                data: { processingStartedAt: null, processingAttempts: 0, processingError: null },
            }),
        ])
    },
})

/**
 * Resizes the buffer down to the given width and encodes it as avif.
 * Only width is passed to sharp. Height scales automatically, so aspect ratio is preserved.
 * withoutEnlargement means a narrower source is returned unchanged instead of upscaled.
 * resolveWithObject also returns the real encoded width and height.
 */
export async function resizeToAvifBuffer(buffer: Buffer, width: number) {
    return await sharp(buffer, { limitInputPixels: maxImageInputPixels })
        .resize({ width, withoutEnlargement: true })
        .toFormat('avif')
        .avif(avifConvertionOptions)
        .toBuffer({ resolveWithObject: true })
}

async function createResizedAvifInStore(buffer: Buffer, width: number) {
    const { data, info } = await resizeToAvifBuffer(buffer, width)
    const { name } = await cacheImageStore.createFile(data)
    return { fsLocation: name, width: info.width, height: info.height }
}

/**
 * Makes the avifs, and gives what the row records of them. The ones written before a failure are left as
 * orphans, which the store destroys.
 */
export async function createRasterVariants(buffer: Buffer) {
    const { width: sourceWidth = Infinity } = await sharp(buffer, { limitInputPixels: maxImageInputPixels }).metadata()
    const createAtMost = async (width: number) => await createResizedAvifInStore(buffer, Math.min(width, sourceWidth))

    const tiny = await createAtMost(tinySize.maxWidth)
    const made: MadeVariant[] = [{ ...tinySize, file: tiny }]
    for (const size of otherSizesWithOwnWidth(sourceWidth)) {
        made.push({ ...size, file: await createAtMost(size.maxWidth) })
    }
    return { fsLocationTinySize: tiny.fsLocation, ...recordOf(made) }
}

/** Makes the jpeg, whatever the size of the source and never enlarged, and gives what the row records of it. */
export async function createJpegVariant(buffer: Buffer) {
    const { data, info } = await sharp(buffer, { limitInputPixels: maxImageInputPixels })
        .autoOrient()
        .resize({ width: jpegVariant.maxWidth, withoutEnlargement: true })
        .flatten({ background: jpegVariant.background })
        .jpeg({ quality: jpegVariant.quality })
        .toBuffer({ resolveWithObject: true })
    const { name } = await cacheImageStore.createFile(data)
    return recordOf([{ ...jpegVariant, file: { fsLocation: name, width: info.width, height: info.height } }])
}

/**
 * The blur placeholder of a raster image, as an inline data url. Decoding the image to make it is also
 * the check that the file is an image sharp can read, within the pixel limit, so it is made before the
 * original is stored.
 */
export async function placeholderDataUrlOf(buffer: Buffer): Promise<string> {
    try {
        const { data } = await resizeToAvifBuffer(buffer, imageSizes.placeholder)
        return `data:image/avif;base64,${data.toString('base64')}`
    } catch {
        throw new ServiceError('BAD PARAMETERS', [{
            path: ['file'],
            message: `Bildet kunne ikke leses. Det kan være skadet, i et format som ikke støttes, eller større enn ${
                maxImageInputPixels / 1_000_000
            } megapiksler.`,
        }])
    }
}

function otherSizesWithOwnWidth(sourceWidth: number) {
    const widthOf = (size: ImageVariant) => Math.min(size.maxWidth, sourceWidth)
    const others = avifSizesSmallestFirst.filter(size => size !== tinySize)
    return others.filter((size, index) => (
        [tinySize, ...others.slice(0, index)].every(earlier => widthOf(earlier) !== widthOf(size))
    ))
}

type Columns = ImageVariant['columns']
type MadeVariant = { columns: Columns, file: { fsLocation: string, width: number, height: number } }

/** Assigned column by column, since the compiler does not check the value of a computed key. */
function recordOf(made: MadeVariant[]) {
    const record: Partial<Record<Columns['fsLocation'], string> & Record<Columns['width' | 'height'], number>> = {}
    for (const { columns, file } of made) {
        record[columns.fsLocation] = file.fsLocation
        record[columns.width] = file.width
        record[columns.height] = file.height
    }
    return record
}
