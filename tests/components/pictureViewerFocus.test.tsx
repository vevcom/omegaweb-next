import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { ExpandedImage } from '@/services/images/subservice/types'

// The domain is read from a provider a page has, and what is in view is told of by the browser. The panel is
// imported after the mocks.
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/image-collections')
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, false] }))
const loading = import('@/components/Image/ImagePanel/ImagePanel')

const images = [
    imageOf(1, { licenseName: 'CC', licenseLink: 'https://license.test/cc' }),
    imageOf(2, {}),
    imageOf(3, {}),
]
const readImages = () => Promise.resolve({ success: true as const, data: images })
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const { default: ImagePanel } = await loading
    page = await mountedInFakeDocument(
        <ImagePanel readPageOfImagesInCollectionAction={readImages} pageSize={20} withImageDisplay />
    )
    await page.press(tileOf(2))
})

afterEach(() => page.unmount())

describe('the large view of a picture', () => {
    test('takes the focus as it opens, and gives it back to the tile that opened it', async () => {
        expect(nameOfFocused()).toBe('Lukk')

        await page.press('Neste bilde')
        await page.press('Lukk')
        expectClosed()
        expect(nameOfFocused()).toBe('tile 2')
    })

    test.each(['mouse', 'tap'] as const)('gives the focus back to the tile after a press outside, by %s', async by => {
        await page.pressOutside(by)

        expectClosed()
        expect(nameOfFocused()).toBe('tile 2')
    })

    test('is all a tap outside closes, which is no click on what lies beneath', async () => {
        expect(await page.tapWhatGoes()).toEqual({ clicks: false })

        expectClosed()
    })

    test('lets the focus be as the picture changes, and takes it back when what held it is gone', async () => {
        await page.press('Forrige bilde')
        expect(nameOfFocused()).toBe('Forrige bilde')

        focus(page.labelled('A', 'CC'))
        await page.releaseKeyIn(page.focused(), 'ArrowRight')
        expect(page.all('A')).toHaveLength(0)
        expect(nameOfFocused()).toBe('Lukk')
    })

    test('keeps Tab inside, from the last control to the first and back', async () => {
        await page.press('Forrige bilde')
        expect(await met(4)).toEqual(['Neste bilde', 'SELECT', 'A', 'Lukk'])
        expect(await met(3, { shift: true })).toEqual(['A', 'SELECT', 'Neste bilde'])
    })
})

/** What has the focus after each of some presses of Tab. */
async function met(presses: number, { shift }: { shift?: boolean } = {}) {
    const names: unknown[] = []
    while (names.length < presses) {
        await page.pressTab({ shift })
        names.push(nameOfFocused())
    }
    return names
}

function focus(element: object) {
    if (element instanceof HTMLElement) element.focus()
}

function expectClosed() {
    expect(page.all('BUTTON')).toHaveLength(images.length)
}

/** The buttons over the tiles come first, in the order of the pictures. */
function tileOf(id: number) {
    return page.all('BUTTON')[id - 1]
}

/** What has the focus by its label, or by its place for a tile, whose button has none. */
function nameOfFocused() {
    const focused = page.focused()
    const tile = page.all('BUTTON').slice(0, images.length).indexOf(focused)
    return tile === -1 ? propsOf(focused)['aria-label'] ?? focused.nodeName : `tile ${tile + 1}`
}

function imageOf(id: number, license: Partial<Pick<ExpandedImage, 'licenseName' | 'licenseLink'>>): ExpandedImage {
    return {
        id,
        name: `Bilde ${id}`,
        type: 'RASTER',
        fsLocationOriginal: `${id}.png`,
        placeholderDataUrl: null,
        processingStartedAt: null,
        processingAttempts: 0,
        processingError: null,
        processedFiles: null,
        extOriginal: 'png',
        alt: '',
        collectionId: 1,
        credit: null,
        licenseName: null,
        licenseLink: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        standardImage: null,
        ...license,
    }
}
