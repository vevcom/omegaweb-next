import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { Session } from '@/auth/session/Session'
import { beforeAll, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

// The session of the browser is read from a provider a page has, so it is given by a mock, and the list is the
// special collections it is handed alone, which it shows behind a switch. The page is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/app/(omegaweb)/image-collections/ImageCollectionList', () => ({
    __esModule: true,
    default: ({ specialCollections }: { specialCollections: ExpandedImageCollection[] }) => (
        <i>{specialCollections.map(collection => collection.special).join()}</i>
    ),
}))
const loading = import('@/app/(omegaweb)/image-collections/page')
let page: Awaited<typeof loading>['default']

beforeAll(async () => {
    page = (await loading).default
})

test('the page of the image collections lists for a visitor the special collections a visitor may read', async () => {
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })

    expect(renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)).toContain('<i>STANDARDIMAGES</i>')
})
