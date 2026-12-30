import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { createImageWithJpeg } from 'tests/imageCollections'
import { Session } from '@/auth/session/Session'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import { specialImagePanelOperations } from '@/services/images/specialPanels/operations'
import { afterEach, beforeAll, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { ExpandedImage, ExpandedImageCollection } from '@/services/images/subservice/types'
import type { ReactNode } from 'react'

// The session is read from a provider a page has, the pop-up of the overlay is its content alone, and so are the
// parts that read in the browser. What is tested is imported after the mocks.
let mockSession: AnySession = Session.empty()
let mockImage: ExpandedImage
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/app/_components/Form/Form', () => ({
    Form: {
        Editable: ({ children }: { children: ReactNode }) => children,
        Form: ({ submitText }: { submitText: string }) => <i>{submitText}</i>,
    },
}))
jest.mock('../../src/app/_components/Image/ImagePanel/ImagePanel', () => ({
    __esModule: true,
    default: ({ onSelectedImageChange }: { onSelectedImageChange: (image: ExpandedImage) => void }) => <>
        <i>Bildene</i>
        <button onClick={() => onSelectedImageChange(mockImage)}>Velg bildet</button>
    </>,
}))
jest.mock('../../src/app/_components/Paging/Paging', () => ({
    Paging: { Provider: () => <i>Albumene</i>, EndlessScroll: () => null },
}))
jest.mock('../../src/app/_components/UI/ButtonLink', () => ({ __esModule: true, default: () => null }))
const loading = import('@/components/Cms/CmsImage/CmsImageEditor')
let CmsImageEditor: Awaited<typeof loading>['default']
let standardImages: ExpandedImageCollection
let productImages: ExpandedImageCollection
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    CmsImageEditor = (await loading).default
    mockImage = await createImageWithJpeg('eget-bilde')
    standardImages = await specialImagePanelOperations.STANDARDIMAGES.internal.read.internalCall({})
    productImages = await specialImagePanelOperations.PRODUCTIMAGES.internal.read.internalCall({})
})

afterEach(() => page.unmount())

test('an image held to a collection of its own is picked from that one alone, or uploaded', async () => {
    mockSession = Session.fromJsObject({ user: null, permissions: ['SHOP_ADMIN'], memberships: [] })
    page = await editorWith([standardImages, productImages])
    expect(shown()).toEqual(['Bildene'])
    expect(collectionsOffered()).toEqual([])

    await page.press('Last opp nytt bilde')
    expect(shown()).toEqual(['Skjemaet'])

    await page.press('Velg fra Produktbilder')
    expect(shown()).toEqual(['Bildene'])
})

test('the save of a picked image is not offered beside the upload, and is again when it is left', async () => {
    mockSession = Session.fromJsObject({ user: null, permissions: ['SHOP_ADMIN'], memberships: [] })
    page = await editorWith([standardImages, productImages])
    await page.press('Velg bildet')
    expect(shown()).toContain('Endre')

    await page.press('Last opp nytt bilde')
    expect(shown()).toEqual(['Skjemaet'])

    await page.press('Velg fra Produktbilder')
    expect(shown()).toContain('Endre')
})

test('one who may not look through the collection is given the upload alone', async () => {
    mockSession = Session.empty()
    page = await editorWith([standardImages])

    expect(shown()).toEqual(['Skjemaet'])
    expect(page.all('BUTTON')).toEqual([])
    expect(page.all('P').map(textOf)).not.toContain('Velg et bilde for å legge det til')
})

function editorWith(specialCollections: ExpandedImageCollection[]) {
    return mountedInFakeDocument(
        <CmsImageEditor
            cmsImage={{
                id: 1,
                name: 'vare',
                image: null,
                imageId: null,
                special: null,
                articleSectionId: null,
                createdAt: new Date(0),
                updatedAt: new Date(0),
            }}
            capability={ClientCapabilities.bind(
                ClientCapabilities.under(productClientCapabilities, 'updateCmsImage'),
                {
                    implementationParams: { productId: 1 },
                    authorizerData: { visibility: null, soldElsewhere: false, ...noImagePicked },
                },
            )}
            specialCollections={specialCollections}
            ownCollection={{ special: 'PRODUCTIMAGES', uploadForm: <i>Skjemaet</i> }}
        />
    )
}

function shown() {
    const watched = ['Bildene', 'Albumene', 'Skjemaet', 'Endre']
    return page.all('I').map(textOf).filter(text => watched.includes(text))
}

function collectionsOffered() {
    return page.all('BUTTON').map(node => propsOf(node)['aria-label']).filter(Boolean)
}
