import { by } from '@/lib/routes/by'
import { hrefOfLink } from '@/lib/routes/link'
import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { paramsOf, routes, searchOf } from '@/lib/routes/routes'
import { oneOf, segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import type { Link, LinkHref } from '@/lib/routes/link'
import type { Mount } from '@/lib/routes/routes'
import type { SiteName } from '@/lib/sites/site'
import type { Committee } from '@/prisma-generated-pn-types'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

/** Refuses a value whose type is not the expected one to the letter. */
function exactly<Expected>() {
    return <Actual>(actual: Actual, ...same: Equal<Actual, Expected> extends true ? [] : ['another type']) => (
        [actual, same]
    )
}

const follow = (link: Link | LinkHref) => hrefOfLink(link)

type Company = { name: string, id: number, vat: string | null, web?: string }
type JobAd = { articleName: string, id: number }

const careers = routes({ site: 'CAREERS', mount: '' }, {
    about: page('about'),
    companies: page('companies', {
        company: dynamicPage('[nameAndId]', by<Company>().nameAndId({ name: 'name', id: 'id' }), {
            users: page('users', { user: dynamicPage('[userNameAndId]', segments.personAndId) }),
        }),
    }, { query: { name: QueryParams.companyName, onlyActive: QueryParams.onlyActive } }),
    committee: dynamicPage('committees/[shortName]', by<Committee>().name('shortName'), { chat: page('chat') }, {
        query: { search: QueryParams.search },
    }),
    kind: dynamicFolder('kinds/[kind]', oneOf('size', ['big', 'small']), { node: dynamicPage('[nodeId]', segments.id) }),
    issue: dynamicPage('issues/[year]', segments.year, { files: dynamicPage('[[...path]]', segments.path) }),
})
const kit = <const OnSite extends SiteName>(config: Mount<OnSite>) => routes(config, {
    list: page('/'),
    jobAd: dynamicPage('[nameAndId]', by<JobAd>().nameAndId({ name: 'articleName', id: 'id' })),
})
const onRevue = kit({ site: 'REVUE', mount: '/job-ads' })
declare const committee: Committee
const kake = { name: 'Kake', id: 1 }

// Links.

follow(careers.about.hash('team'))
follow(careers.about.href)
follow(careers.companies.query({ name: 'Kake & co', onlyActive: null }))
follow(careers.companies.company(kake).users)
follow(careers.companies.company(kake).users.user({ firstname: 'Kari', lastname: 'Nordmann', id: 2 }))
follow(careers.committee(committee))
follow(careers.committee({ shortName: 'webkom' }).query({ search: 'a' }))
follow(careers.kind({ size: 'big' }).node({ id: 1 }))
follow(careers.issue({ year: 2026 }).files({ path: [] }))
follow(onRevue.jobAd({ articleName: 'Kokk', id: 3 }))

// @ts-expect-error A page that is not declared.
void careers.abuot
// @ts-expect-error A page that is not under this one.
void careers.companies.company(kake).archive
// @ts-expect-error A page under one that has none.
void careers.about.history
// @ts-expect-error A folder has no page.
follow(careers.kind({ size: 'big' }))
// @ts-expect-error A page named by data, without it.
follow(careers.committee)
// @ts-expect-error A page under one named by data, without it: a route, and no link.
follow(careers.committee.chat)
// @ts-expect-error Data of the wrong type.
careers.companies.company({ name: 'Kake', id: '1' })
// @ts-expect-error Data that lacks a part.
careers.companies.company({ id: 1 })
// @ts-expect-error Data without the field that is bound.
careers.committee({ name: 'webkom' })
// @ts-expect-error A value that is none of those declared.
careers.kind({ size: 'medium' })
// @ts-expect-error A search parameter the page does not declare.
careers.companies.query({ search: 'Kake' })
// @ts-expect-error A search parameter of the wrong type.
careers.companies.query({ name: 1 })
// @ts-expect-error A page that declares no search parameters.
void careers.about.query
// @ts-expect-error What only has an href is no link.
follow({ href: careers.about.href, name: 'Om oss' })
// @ts-expect-error An address written by hand is no declared page's.
follow(appHref('/career/abuot'))

// Declarations.

// @ts-expect-error A field the model lacks.
by<Company>().name('shortName')
// @ts-expect-error A field of another type than the kind takes.
by<Company>().name('id')
// @ts-expect-error A field that may be null.
by<Company>().name('vat')
// @ts-expect-error A field that may be left out.
by<Company>().name('web')
// @ts-expect-error A map with a field of another type.
by<Company>().nameAndId({ name: 'id', id: 'id' })
// @ts-expect-error A map that lacks a field.
by<Company>().nameAndId({ name: 'name' })
// @ts-expect-error Data in the address that nothing says how to write.
page('[username]')
// @ts-expect-error Data where the path has none.
dynamicPage('users', segments.name)
// @ts-expect-error A way of its own to write an address.
dynamicPage('[id]', { encode: ({ id }: { id: number }) => `${id}`, decode: () => null })
// @ts-expect-error Two parts that are data in one path.
dynamicPage('[filter]/[id]', segments.id)
// @ts-expect-error A kind of one text where the folder takes several.
dynamicPage('[...id]', segments.id)
// @ts-expect-error The same, bound to a model.
dynamicPage('[[...shortName]]', by<Committee>().name('shortName'))
// @ts-expect-error A kind of several texts where the folder takes one.
dynamicPage('[path]', segments.path)
// @ts-expect-error The same, for a folder.
dynamicFolder('[path]', segments.path, {})
// @ts-expect-error A slash before the name of the folder.
page('/news')
// @ts-expect-error A page cannot have the name of a link's own member.
page('news', { query: page('query') })
// @ts-expect-error Nor can one at the top of a part.
routes({ site: 'CAREERS', mount: '' }, { href: page('href') })

// The site of a link.

exactly<Link<'REVUE'>>()(onRevue.list.hash('a'))
// @ts-expect-error A page of another site.
exactly<Link<'CAREERS'>>()(onRevue.list.hash('a'))

// What a page gets, by the name in the brackets.

exactly<{ nameAndId: { name: string, id: number }, userNameAndId: { name: string, id: number } } | null>()(
    paramsOf(careers.companies.company.users.user, {})
)
exactly<{ shortName: string } | null>()(paramsOf(careers.committee.chat, {}))
exactly<{ kind: 'big' | 'small', nodeId: number } | null>()(paramsOf(careers.kind.node, {}))
exactly<{ year: number, path: string[] } | null>()(paramsOf(careers.issue.files, {}))
exactly<{ name: string | null, onlyActive: boolean | null }>()(searchOf(careers.companies, {}))
// @ts-expect-error The check itself refuses another type.
exactly<{ shortName: number } | null>()(paramsOf(careers.committee.chat, {}))

// @ts-expect-error A folder is no page's route.
searchOf(careers.kind, {})
