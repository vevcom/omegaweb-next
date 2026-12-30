import { serverPage } from '@/app/ServerPage'
import { PageKit } from '@/lib/routes/pageKit'
import { by } from '@/lib/routes/by'
import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { PageKitConfig } from '@/lib/routes/pageKit'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Pages = PageKitConfig<{ titles: { list: string } }>
type Event = { name: string, id: number }

const kit = PageKit(({ mount }: Pages) => routes(mount, {
    list: page('/', {}, { query: { search: QueryParams.search } }),
    event: dynamicPage('[nameAndId]', by<Event>().nameAndId({ name: 'name', id: 'id' }), {
        attendance: page('attendance'),
    }),
    kind: dynamicFolder('kinds/[kind]', segments.name, { node: dynamicPage('[nodeId]', segments.id) }),
}))
const render = () => null

const listPage = kit.page({
    route: 'list',
    operation: ({ searchParams, config }) => ({ search: searchParams.search, title: config.titles.list }),
    metadata: ({ title }, { config }) => ({ title: title + config.titles.list }),
    render: ({ data, routes: { event } }) => event({ name: data.title, id: 1 }).attendance.href,
})
kit.page({ route: 'event', operation: ({ params }) => params.nameAndId.id.toFixed(), render })
kit.page({ route: 'event.attendance', operation: ({ params }) => params.nameAndId.name.trim(), render })
kit.page({
    route: 'kind.node', operation: ({ params }) => params.kind.trim() + params.nodeId.toFixed(), render,
})

const pages: Pages = { mount: { site: 'REVUE', mount: '/events' }, config: { titles: { list: 'Det som skjer' } } }
void serverPage(listPage(pages)).generateMetadata
void kit.routes(pages).event({ name: 'Fest', id: 1 }).attendance.href

// @ts-expect-error A config that lacks what the kit's pages need.
listPage({ mount: pages.mount })
// @ts-expect-error A route the kit does not have.
kit.page({ route: 'archive', operation: () => null, render })
// @ts-expect-error A folder has no page.
kit.page({ route: 'kind', operation: () => null, render })
// @ts-expect-error What the address does not hold.
kit.page({ route: 'event', operation: ({ params }) => void params.shortName, render })
// @ts-expect-error A search parameter the page does not declare.
kit.page({ route: 'list', operation: ({ searchParams }) => void searchParams.name, render })

const withoutConfig = PageKit(({ mount }) => routes(mount, { list: page('/') }))
void withoutConfig.routes({ mount: pages.mount }).list.href
withoutConfig.page({ route: 'list', operation: ({ mount }) => mount.site, render })
// @ts-expect-error A config the kit does not have.
withoutConfig.page({ route: 'list', operation: ({ config }) => void config, render })
