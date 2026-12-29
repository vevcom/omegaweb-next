import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { beforeEach, expect, jest, test } from '@jest/globals'

// Imported after the mock, since an import at the top is run before it.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
const serverPageModule = import('@/app/ServerPage')

const NAME = 'a/b å 100%25'
const { list } = routes({ site: 'OMEGAWEB', mount: '' }, {
    list: page('list', {
        item: dynamicPage('[of]', by<{ of: string }>().name('of'), {
            one: dynamicPage('[itemId]', segments.id, {}, { query: { search: QueryParams.search } }),
        }),
    }),
})

const pageOperation = jest.fn((args: { params: { of: string, itemId: number }, searchParams: object }) => args)
const layoutOperation = jest.fn((args: { params: { of: string } }) => args)

beforeEach(() => {
    pageOperation.mockClear()
    layoutOperation.mockClear()
})

test('a page, its metadata and a layout get what stands in the address as it was given to the link', async () => {
    const { serverPage, serverLayout } = await serverPageModule
    const shown = serverPage({ route: list.item.one, operation: pageOperation, metadata: () => ({}), render: () => null })
    const layout = serverLayout({ route: list.item, operation: layoutOperation, render: () => null })
    const [, , of, itemId] = list.item({ of: NAME }).one({ id: 7 }).href.split('/')

    await shown.page(propsOf({ of, itemId }, { search: 'x', other: 'y' }))
    // Next hands generateMetadata the params decoded.
    await shown.generateMetadata(propsOf({ of: NAME, itemId }, { search: 'x', other: 'y' }))
    await layout({ ...propsOf({ of }), children: null })

    expect(pageOperation.mock.calls.map(([{ params, searchParams }]) => ({ params, searchParams })))
        .toEqual(Array(2).fill({ params: { of: NAME, itemId: 7 }, searchParams: { search: 'x' } }))
    expect(layoutOperation.mock.calls.map(([{ params }]) => params)).toEqual([{ of: NAME }])
})

test('a page is not found where its route reads nothing, and its operation is not run', async () => {
    const { serverPage } = await serverPageModule
    const shown = serverPage({ route: list.item.one, operation: pageOperation, render: () => null })

    await expect(shown.page(propsOf({ of: 'a', itemId: 'syv' })))
        .rejects.toHaveProperty('digest', expect.stringContaining('404'))
    expect(pageOperation).not.toHaveBeenCalled()
})

function propsOf(params: object, searchParams = {}) {
    return { params: Promise.resolve(params), searchParams: Promise.resolve(searchParams) }
}
