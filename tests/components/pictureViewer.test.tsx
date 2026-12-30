import { below, mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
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
]
const readImages = () => Promise.resolve({ success: true as const, data: images })
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const { default: ImagePanel } = await loading
    page = await mountedInFakeDocument(
        <ImagePanel readPageOfImagesInCollectionAction={readImages} pageSize={20} withImageDisplay />
    )
    await page.press('Åpne Bilde 1')
})

afterEach(() => page.unmount())

test('the large view of a picture begins with the button that closes it, which has the focus as it opens', () => {
    const [view] = page.all('DIALOG')
    const controls = below(view).filter(node => ['A', 'BUTTON', 'INPUT', 'SELECT'].includes(node.nodeName ?? ''))

    expect(page.all('A')).toHaveLength(1)
    expect(propsOf(controls[0])['aria-label']).toBe('Lukk')
})

test('the large view of a picture is closed when the browser asks it to, as it does on Escape', async () => {
    await page.tell(page.all('DIALOG')[0], 'onCancel')

    expect(page.all('DIALOG')).toEqual([])
    expect(page.all('BUTTON')).toHaveLength(images.length)
})

test('the large view has the focus when the link that had it goes with its picture', async () => {
    page.focusOn(page.all('A')[0])
    expect(page.focused()).toBe('A CC')

    await page.press('Neste bilde')
    expect(page.all('A')).toEqual([])
    expect(page.focused()).toBe('DIALOG')
})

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
