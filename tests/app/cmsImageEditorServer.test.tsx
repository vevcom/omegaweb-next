import './requestHeaders'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { frontpageClientCapabilities } from '@/capabilities/frontpage/clientCapabilities'
import { specialImagePanelServerCapabilities } from '@/capabilities/images/specialPanels/serverCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { frontpageOperations } from '@/services/frontpage/operations'
import { beforeAll, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

// Outside a server render React's `cache` remembers nothing, so it is given one that does, and the editor is the
// collections it is handed alone. What is tested is imported after the mocks.
jest.mock('react', () => ({
    ...jest.requireActual<object>('react'),
    cache: (read: () => unknown) => {
        let result: unknown
        return () => (result ??= read())
    },
}))
jest.mock('../../src/app/_components/Cms/CmsImage/CmsImageEditor', () => ({
    __esModule: true,
    default: ({ specialCollections }: { specialCollections: ExpandedImageCollection[] }) => (
        <i>{specialCollections.map(collection => collection.special).join()}</i>
    ),
}))
const loading = import('@/components/Cms/CmsImage/CmsImageEditorServer')
let CmsImageEditorServer: Awaited<typeof loading>['default']

beforeAll(async () => {
    CmsImageEditorServer = (await loading).default
})

test('every editor of a render is handed the special collections the session may look through, read once', async () => {
    const readCollection = jest.spyOn(specialImagePanelServerCapabilities.STANDARDIMAGES, 'readCollection')
    const cmsImage = await frontpageOperations.cmsImages.read({ params: { special: 'FRONTPAGE_1' }, bypassAuth: true })
    const capability = ClientCapabilities.bind(
        ClientCapabilities.under(ClientCapabilities.under(frontpageClientCapabilities, 'cmsImages'), 'update'),
        { authorizerData: noImagePicked },
    )

    const { prelude } = await prerender(<>
        <CmsImageEditorServer cmsImage={cmsImage} capability={capability} />
        <CmsImageEditorServer cmsImage={cmsImage} capability={capability} />
    </>)

    expect((await new Response(prelude).text()).match(/<i>.*?<\/i>/g))
        .toEqual(['<i>STANDARDIMAGES</i>', '<i>STANDARDIMAGES</i>'])
    expect(readCollection).toHaveBeenCalledTimes(1)
})
