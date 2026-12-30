import { imageSizes, maxImageBatchSizeBytes, maxImageCountInOneBatch } from './constants'
import { storeLib } from '@/services/store/lib'
import type { ExpandedImage, ImageResolution, ImageSize } from './types'

export const imageLib = {
    sourceForResolution,
    jpegOf,
    srcSetFor,
    resolutionForWidth,
    batches,
    nameFromFile,
} as const

/** Smallest to largest. Fallback walks this list when a tier is missing. */
const sizesSmallestFirst: ImageSize[] = ['MICRO', 'TINY', 'SMALL', 'MEDIUM', 'LARGE', 'HUGE']

const originalPath = (image: ExpandedImage) => storeLib.filePath('ORIGINAL_IMAGE', image.fsLocationOriginal)
const variantPath = (fsLocation: string) => storeLib.filePath('CACHE_IMAGE', fsLocation)

/** Ascending by width. Matches the tiers the processing pipeline produces. */
const widthsBySize: [ImageSize, number][] = [
    ['MICRO', imageSizes.micro],
    ['TINY', imageSizes.tiny],
    ['SMALL', imageSizes.small],
    ['MEDIUM', imageSizes.medium],
    ['LARGE', imageSizes.large],
    ['HUGE', imageSizes.huge],
]

/**
 * Resolves what to actually put in an img src for a given resolution. The resized variants are
 * produced in the background after upload, so until processing finishes anything but ORIGINAL
 * falls back to the inline blur placeholder.
 *
 * Svgs have neither: a vector is the right file at every resolution, and it is available the moment
 * it is uploaded, so it is served as-is regardless of what was asked for.
 *
 * A tier the processing pipeline skipped has no stored file. See createRasterVariants. The
 * nearest smaller tier that does exist is served instead, falling back upward past micro since
 * tiny is the one guaranteed to exist once processedFiles does.
 */
function sourceForResolution(image: ExpandedImage, resolution: ImageResolution): string {
    if (image.type === 'SVG') return originalPath(image)
    if (resolution === 'ORIGINAL') return originalPath(image)
    if (!image.processedFiles) return image.placeholderDataUrl ?? originalPath(image)

    const { processedFiles } = image
    const fsLocationBySize = {
        MICRO: processedFiles.fsLocationMicroSize,
        TINY: processedFiles.fsLocationTinySize,
        SMALL: processedFiles.fsLocationSmallSize,
        MEDIUM: processedFiles.fsLocationMediumSize,
        LARGE: processedFiles.fsLocationLargeSize,
        HUGE: processedFiles.fsLocationHugeSize,
    } satisfies Record<ImageSize, string | null>

    const resolutionIndex = sizesSmallestFirst.indexOf(resolution)
    for (let index = resolutionIndex; index >= 0; index--) {
        const fsLocation = fsLocationBySize[sizesSmallestFirst[index]]
        if (fsLocation) return variantPath(fsLocation)
    }
    for (let index = resolutionIndex + 1; index < sizesSmallestFirst.length; index++) {
        const fsLocation = fsLocationBySize[sizesSmallestFirst[index]]
        if (fsLocation) return variantPath(fsLocation)
    }
    // Unreachable. fsLocationTinySize is never null once processedFiles exists.
    return originalPath(image)
}

/**
 * The jpeg of an image, for what takes no avif, such as link previews. Null for svgs, and for a raster image
 * until the image worker has made it.
 */
function jpegOf(image: ExpandedImage) {
    if (image.type === 'SVG' || !image.processedFiles?.fsLocationJpeg) return null

    const { fsLocationJpeg, widthJpeg, heightJpeg } = image.processedFiles
    return { src: variantPath(fsLocationJpeg), width: widthJpeg ?? undefined, height: heightJpeg ?? undefined }
}

/**
 * Builds a srcset from each variant's real width so the browser can pick density itself.
 * Undefined for svgs, unprocessed images, and images with no recorded width.
 */
function srcSetFor(image: ExpandedImage): string | undefined {
    if (image.type === 'SVG' || !image.processedFiles) return undefined

    const { processedFiles } = image
    const variantsSmallestFirst: [string | null, number | null][] = [
        [processedFiles.fsLocationMicroSize, processedFiles.widthMicroSize],
        [processedFiles.fsLocationTinySize, processedFiles.widthTinySize],
        [processedFiles.fsLocationSmallSize, processedFiles.widthSmallSize],
        [processedFiles.fsLocationMediumSize, processedFiles.widthMediumSize],
        [processedFiles.fsLocationLargeSize, processedFiles.widthLargeSize],
        [processedFiles.fsLocationHugeSize, processedFiles.widthHugeSize],
    ]

    const srcSet = variantsSmallestFirst
        .filter((variant): variant is [string, number] => variant[0] !== null && variant[1] !== null)
        .map(([fsLocation, width]) => `${variantPath(fsLocation)} ${width}w`)
        .join(', ')

    return srcSet.length > 0 ? srcSet : undefined
}

/**
 * Picks the smallest stored resolution that is at least as wide as the requested display width.
 * This keeps the browser from upscaling the image, which would look blurry.
 * Falls back to the largest tier once the display width exceeds every stored size.
 * Ignores device pixel ratio. Retina screens may get an undersized match.
 */
function resolutionForWidth(width: number): ImageSize {
    const size = widthsBySize.find(([, sizeWidth]) => sizeWidth >= width)
    return size ? size[0] : 'HUGE'
}

/**
 * The files in batches, in their order, each sent in one upload request: at most `maxImageCountInOneBatch` files and
 * `maxImageBatchSizeBytes` in all, and a file too large to share a batch alone.
 */
function batches(files: File[]): File[][] {
    return files.reduce<File[][]>((earlier, file) => {
        const last = earlier.at(-1)
        const size = last?.reduce((total, batched) => total + batched.size, 0) ?? 0
        if (!last || last.length >= maxImageCountInOneBatch || size + file.size > maxImageBatchSizeBytes) {
            return [...earlier, [file]]
        }
        return [...earlier.slice(0, -1), [...last, file]]
    }, [])
}

/** What an image is called by its file when no one has named it. */
function nameFromFile(file: File) {
    return file.name.split('.')[0]
}
