import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { StorableExtension } from '@/services/store/fileExtensions'
import type { ImageSize } from '@/lib/images/resolutionForWidth'
import type { StoreFileOwner } from '@/services/store/constants'
import type { Prisma, ProcessedImageFiles } from '@/prisma-generated-pn-types'

type StorableExtensions = readonly StorableExtension[]

/**
 * Room for full-size exports from a professional camera: a max-quality jpeg from a 45 to 61 megapixel
 * camera is about 15 to 40mb. The memory an image takes to process is bounded by maxImageInputPixels.
 */
export const maxImageFileSizeMb = 50

export const maxImageFileSizeBytes = maxImageFileSizeMb * 1024 * 1024

export const maxImageCountInOneBatch = 10

/**
 * The most one upload request may carry in total. The client splits a batch so it stays under this,
 * and a single image of the largest size always fits. Must stay below maxRequestBodySize in
 * next.config.ts.
 */
export const maxImageBatchSizeMb = 60

export const maxImageBatchSizeBytes = maxImageBatchSizeMb * 1024 * 1024

/**
 * The most pixels an image may have for sharp to decode it: enough for a 61 megapixel camera, and a
 * quarter of sharp's default, which lets a small file that decodes to a huge image take the memory of
 * the server.
 */
export const maxImageInputPixels = 64_000_000

export const imageSizes = {
    placeholder: 16,
    micro: 160,
    tiny: 320,
    small: 640,
    medium: 960,
    large: 1280,
    huge: 1920,
} as const

/** The size made of every picture, however small, so there is always one to show. */
export const tinySize = {
    name: 'TINY',
    maxWidth: imageSizes.tiny,
    columns: columnsNamed('TinySize'),
    storeOwner: 'tinySizeOf',
} as const satisfies NamedSize

export const avifSizesSmallestFirst = [
    { name: 'MICRO', maxWidth: imageSizes.micro, columns: columnsNamed('MicroSize'), storeOwner: 'microSizeOf' },
    tinySize,
    { name: 'SMALL', maxWidth: imageSizes.small, columns: columnsNamed('SmallSize'), storeOwner: 'smallSizeOf' },
    { name: 'MEDIUM', maxWidth: imageSizes.medium, columns: columnsNamed('MediumSize'), storeOwner: 'mediumSizeOf' },
    { name: 'LARGE', maxWidth: imageSizes.large, columns: columnsNamed('LargeSize'), storeOwner: 'largeSizeOf' },
    { name: 'HUGE', maxWidth: imageSizes.huge, columns: columnsNamed('HugeSize'), storeOwner: 'hugeSizeOf' },
] as const satisfies readonly NamedSize[]

export const imageProcessing = {
    /** How many times an image is claimed before it is left alone until an admin resets it. */
    maxAttempts: 3,
    /**
     * The same for an image that has its sizes and lacks only its jpeg. The attempts are counted on, and
     * getting the sizes may have taken all of maxAttempts, so this leaves as many for the jpeg.
     */
    maxAttemptsForJpeg: 6,
    /**
     * How long a worker can take to process an image before its claim is considered stale and
     * another worker can pick it up. This is a safety valve for when a worker dies mid-processing,
     * and - since a failed attempt keeps its claim - it is also the delay between attempts.
     */
    staleClaimMinutes: 2,
} as const

export const avifConvertionOptions = {
    quality: 50,
    lossless: false,
    speed: 8, // default is 5
    chromaSubsampling: '4:2:0',
} as const

/** The jpeg of an image, as wide as link previews ask for, and about as true to it as the avifs are. */
export const jpegVariant = {
    maxWidth: 1200,
    quality: 75,
    /** What a transparent image is laid on, since a jpeg has no transparency. */
    background: '#ffffff',
    columns: columnsNamed('Jpeg'),
    storeOwner: 'jpegOf',
} as const satisfies ImageVariant & { quality: number, background: string }

export const imageVariants = [...avifSizesSmallestFirst, jpegVariant]

/**
 * Formats that go through the background resize pipeline. `jpg` is absent on purpose - the store
 * names every jpeg `jpeg`, so `jpg` can never come back out of it.
 */
export const rasterExtensions = ['png', 'jpeg', 'heic', 'avif', 'webp'] as const satisfies StorableExtensions

export const svgExtensions = ['svg'] as const satisfies StorableExtensions

/**
 * Everything the image system can store. Individual implementations of th image system
 * accept a subset of this.
 */
export const allowedExtensions = [...rasterExtensions, ...svgExtensions] as const

export type ImageExtension = typeof allowedExtensions[number]

export const expandedImageIncluder = {
    processedFiles: true,
} satisfies Prisma.ImageInclude

/** The order the images were made in. */
export const imagePageOrder: SortKeys<
    { imageId: number },
    Prisma.ImageWhereInput,
    Prisma.ImageOrderByWithRelationInput
> = [
    { cursor: 'imageId', column: <At>(id: At) => ({ id }) },
]

export const expandedImageCollectionIncluder = {
    coverImage: { include: expandedImageIncluder },
    images: {
        take: 1,
        orderBy: { createdAt: 'asc' },
        include: expandedImageIncluder,
    },
    _count: { select: { images: true } },
} satisfies Prisma.ImageCollectionInclude

export type ImageVariant = {
    maxWidth: number,
    columns: {
        fsLocation: keyof ProcessedImageFiles & `fsLocation${string}`,
        width: keyof ProcessedImageFiles & `width${string}`,
        height: keyof ProcessedImageFiles & `height${string}`,
    },
    storeOwner: StoreFileOwner,
}

type NamedSize = ImageVariant & { name: ImageSize }

function columnsNamed<Name extends string>(name: Name) {
    return { fsLocation: `fsLocation${name}`, width: `width${name}`, height: `height${name}` } as const
}
