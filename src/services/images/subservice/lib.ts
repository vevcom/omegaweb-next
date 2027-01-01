import { avifSizesSmallestFirst, maxImageBatchSizeBytes, maxImageCountInOneBatch } from './constants'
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

const originalPath = (image: ExpandedImage) => storeLib.filePath('ORIGINAL_IMAGE', image.fsLocationOriginal)
const variantPath = (fsLocation: string) => storeLib.filePath('CACHE_IMAGE', fsLocation)

/**
 * Resolves what to actually put in an img src for a given resolution. The resized variants are
 * produced in the background after upload, so until processing finishes anything but ORIGINAL
 * falls back to the inline blur placeholder.
 *
 * Svgs have neither: a vector is the right file at every resolution, and it is available the moment
 * it is uploaded, so it is served as-is regardless of what was asked for.
 */
function sourceForResolution(image: ExpandedImage, resolution: ImageResolution): string {
    if (image.type === 'SVG') return originalPath(image)
    if (resolution === 'ORIGINAL') return originalPath(image)
    if (!image.processedFiles) return image.placeholderDataUrl ?? originalPath(image)

    const { processedFiles } = image
    const fsLocation = smallerThenLarger(resolution).map(({ columns }) => processedFiles[columns.fsLocation]).find(Boolean)
    return fsLocation ? variantPath(fsLocation) : originalPath(image)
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
    const srcSet = avifSizesSmallestFirst.flatMap(({ columns }) => {
        const [fsLocation, width] = [processedFiles[columns.fsLocation], processedFiles[columns.width]]
        return fsLocation !== null && width !== null ? [`${variantPath(fsLocation)} ${width}w`] : []
    }).join(', ')

    return srcSet.length > 0 ? srcSet : undefined
}

/**
 * Picks the smallest stored resolution that is at least as wide as the requested display width.
 * This keeps the browser from upscaling the image, which would look blurry.
 * Falls back to the largest size once the display width exceeds every stored size.
 * Ignores device pixel ratio. Retina screens may get an undersized match.
 */
function resolutionForWidth(width: number): ImageSize {
    const largest = avifSizesSmallestFirst[avifSizesSmallestFirst.length - 1]
    return (avifSizesSmallestFirst.find(size => size.maxWidth >= width) ?? largest).name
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

/** What an image is called by its file when no one has named it: the file's name without its extension. */
function nameFromFile(file: File) {
    return file.name.replace(/\.[^.]*$/, '')
}

function smallerThenLarger(size: ImageSize) {
    const next = avifSizesSmallestFirst.findIndex(({ name }) => name === size) + 1
    return [...avifSizesSmallestFirst.slice(0, next).reverse(), ...avifSizesSmallestFirst.slice(next)]
}
