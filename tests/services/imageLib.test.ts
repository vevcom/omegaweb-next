import { imageLib } from '@/services/images/subservice/lib'
import { describe, expect, test } from '@jest/globals'
import type { ExpandedImage } from '@/services/images/subservice/types'

type ProcessedFiles = NonNullable<ExpandedImage['processedFiles']>

const wholeImage = imageWith({
    fsLocationMicroSize: 'micro.avif',
    widthMicroSize: 160,
    widthTinySize: 320,
    fsLocationSmallSize: 'small.avif',
    widthSmallSize: 640,
    fsLocationMediumSize: 'medium.avif',
    widthMediumSize: 960,
    fsLocationLargeSize: 'large.avif',
    widthLargeSize: 1280,
    fsLocationHugeSize: 'huge.avif',
    widthHugeSize: 1900,
    fsLocationJpeg: 'preview.jpeg',
    widthJpeg: 1200,
})

describe('the file shown at a size', () => {
    test('is the nearest smaller one where the size was not made, and tiny where nothing smaller was', () => {
        const image = imageWith({ fsLocationSmallSize: 'small.avif', fsLocationHugeSize: 'huge.avif' })

        expect(imageLib.sourceForResolution(image, 'MICRO')).toBe('/store/images/tiny.avif')
        expect(imageLib.sourceForResolution(image, 'TINY')).toBe('/store/images/tiny.avif')
        expect(imageLib.sourceForResolution(image, 'SMALL')).toBe('/store/images/small.avif')
        expect(imageLib.sourceForResolution(image, 'MEDIUM')).toBe('/store/images/small.avif')
        expect(imageLib.sourceForResolution(image, 'LARGE')).toBe('/store/images/small.avif')
        expect(imageLib.sourceForResolution(image, 'HUGE')).toBe('/store/images/huge.avif')
    })

    test('is its own where every size was made', () => {
        expect(imageLib.sourceForResolution(wholeImage, 'MICRO')).toBe('/store/images/micro.avif')
        expect(imageLib.sourceForResolution(wholeImage, 'TINY')).toBe('/store/images/tiny.avif')
        expect(imageLib.sourceForResolution(wholeImage, 'SMALL')).toBe('/store/images/small.avif')
        expect(imageLib.sourceForResolution(wholeImage, 'MEDIUM')).toBe('/store/images/medium.avif')
        expect(imageLib.sourceForResolution(wholeImage, 'LARGE')).toBe('/store/images/large.avif')
        expect(imageLib.sourceForResolution(wholeImage, 'HUGE')).toBe('/store/images/huge.avif')
    })
})

describe('the srcset of an image', () => {
    test('is every size from the smallest up, each with its real width, and never the jpeg', () => {
        expect(imageLib.srcSetFor(wholeImage)).toBe([
            '/store/images/micro.avif 160w',
            '/store/images/tiny.avif 320w',
            '/store/images/small.avif 640w',
            '/store/images/medium.avif 960w',
            '/store/images/large.avif 1280w',
            '/store/images/huge.avif 1900w',
        ].join(', '))
    })

    test('leaves out a size that was not made or has no width, and is none where nothing is left', () => {
        const image = imageWith({ fsLocationSmallSize: 'small.avif', fsLocationHugeSize: 'huge.avif', widthHugeSize: 1920 })

        expect(imageLib.srcSetFor(image)).toBe('/store/images/huge.avif 1920w')
        expect(imageLib.srcSetFor(imageWith({}))).toBeUndefined()
    })
})

test.each([
    [1, 'MICRO'],
    [160, 'MICRO'],
    [161, 'TINY'],
    [320, 'TINY'],
    [321, 'SMALL'],
    [640, 'SMALL'],
    [641, 'MEDIUM'],
    [960, 'MEDIUM'],
    [961, 'LARGE'],
    [1280, 'LARGE'],
    [1281, 'HUGE'],
    [1920, 'HUGE'],
    [1921, 'HUGE'],
])('an image shown %i wide takes the size %s', (width, size) => {
    expect(imageLib.resolutionForWidth(width)).toBe(size)
})

/** An image with tiny, which is always there, and the files given. */
function imageWith(files: Partial<ProcessedFiles>): ExpandedImage {
    return {
        id: 1,
        name: 'Bilde',
        alt: '',
        type: 'RASTER',
        fsLocationOriginal: 'original.png',
        extOriginal: 'png',
        placeholderDataUrl: null,
        processingStartedAt: null,
        processingAttempts: 0,
        processingError: null,
        collectionId: 1,
        credit: null,
        licenseName: null,
        licenseLink: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        standardImage: null,
        processedFiles: {
            id: 1,
            imageId: 1,
            createdAt: new Date(0),
            fsLocationMicroSize: null,
            widthMicroSize: null,
            heightMicroSize: null,
            fsLocationTinySize: 'tiny.avif',
            widthTinySize: null,
            heightTinySize: null,
            fsLocationSmallSize: null,
            widthSmallSize: null,
            heightSmallSize: null,
            fsLocationMediumSize: null,
            widthMediumSize: null,
            heightMediumSize: null,
            fsLocationLargeSize: null,
            widthLargeSize: null,
            heightLargeSize: null,
            fsLocationHugeSize: null,
            widthHugeSize: null,
            heightHugeSize: null,
            fsLocationJpeg: null,
            widthJpeg: null,
            heightJpeg: null,
            ...files,
        },
    }
}
