import { Session } from '@/auth/session/Session'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { PageKit } from '@/lib/routes/pageKit'
import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PageKitConfig } from '@/lib/routes/pageKit'

// There is no request to read the domain or the session from. serverPage is imported after the mocks, since an import
// at the top is run before them.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/app/sharingMetadata', () => ({
    metadataOfPage: ({ title }: { title: string }) => ({ title }),
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
const loading = import('@/app/ServerPage')

type Pages = PageKitConfig<{ title: string }>

const kit = PageKit(({ mount }: Pages) => routes(mount, {
    list: page('/'),
    event: dynamicPage('[nameAndId]', by<{ name: string, id: number }>().nameAndId({ name: 'name', id: 'id' }), {
        attendance: page('attendance', {}, { query: { search: QueryParams.search } }),
    }),
}))
const omega: Pages = { mount: { site: 'OMEGAWEB', mount: '/events' }, config: { title: 'Hvad' } }
const revue: Pages = { mount: { site: 'REVUE', mount: '/shows' }, config: { title: 'Forestillinger' } }

test('a page is given its address, and the config and the routes of the mount it stands at', async () => {
    const { serverPage } = await loading
    const attendancePage = kit.page({
        route: 'event.attendance',
        operation: ({ params, searchParams, config, routes: { list } }) => (
            `${config.title} ${params.nameAndId.id} ${searchParams.search} ${list.href}`
        ),
        metadata: (data, { config, routes: { list } }) => ({ title: `${data} ${config.title} ${list.href}` }),
        render: ({ data, config, routes: { list } }) => <a href={list.href}>{data} {config.title}</a>,
    })
    const props = () => ({
        params: Promise.resolve({ nameAndId: 'fest-7' }),
        searchParams: Promise.resolve({ search: 'x' }),
    })

    expect(await serverPage(attendancePage(omega)).generateMetadata(props())).toEqual({
        title: 'Hvad 7 x /events Hvad /events',
    })
    expect(await serverPage(attendancePage(revue)).generateMetadata(props())).toEqual({
        title: 'Forestillinger 7 x /revue/shows Forestillinger /revue/shows',
    })
    expect(renderToStaticMarkup(
        <PageTitleProvider>{await serverPage(attendancePage(revue)).page(props())}</PageTitleProvider>
    ))
        .toContain('<a href="/revue/shows">Forestillinger 7 x /revue/shows Forestillinger</a>')
})

test('a page without metadata has none', async () => {
    const { serverPage } = await loading
    const listPage = kit.page({
        route: 'list', operation: () => 'list', render: ({ data }) => data,
    })
    const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
    expect(await serverPage(listPage(omega)).generateMetadata(props)).toEqual({})
})
