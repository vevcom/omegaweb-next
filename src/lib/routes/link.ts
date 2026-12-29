import { appHref } from '@/lib/sites/href'
import type { AnyData, DynamicData, QueryDeclaration, RouteNode } from './page'
import type { SiteName } from '@/lib/sites/site'
import type { AppHref } from '@/lib/sites/href'
import type { QueryParam } from '@/lib/queryParams/queryParam'

declare const declared: unique symbol
const siteOfLink: unique symbol = Symbol('siteOfLink')

/** The address of a declared page. A path written by hand is an AppHref and none of these. */
export type LinkHref = AppHref & { readonly [declared]: true }

/** A page of a site, with the data in its address given. Only a part's routes make one. */
export type Link<Site extends SiteName = SiteName> = {
    readonly [siteOfLink]: Site,
    /** What crosses to the browser or is kept as data. The link itself holds functions, which cannot. */
    readonly href: LinkHref,
    hash(anchor: string): Link<Site>,
}

type LinkWithQuery<Site extends SiteName, Query extends QueryDeclaration> = Link<Site> & {
    /** The same page asked for with search parameters. One that is null or undefined is left out. */
    query(values: QueryValues<Query>): Link<Site>,
}

/** The link to a node, with the pages under it. One named by data is a function of it. */
export type LinkTo<Site extends SiteName, Node extends RouteNode> = Node['data'] extends AnyData
    ? (of: OfData<Node['data']>) => LinkAt<Site, Node>
    : LinkAt<Site, Node>

/** What a node is itself: a link where there is a page. */
export type OwnLink<Site extends SiteName, Node extends RouteNode> = Node['hasPage'] extends true
    ? ([keyof Node['query']] extends [never] ? Link<Site> : LinkWithQuery<Site, Node['query']>)
    : unknown

type LinkAt<Site extends SiteName, Node extends RouteNode> =
    & OwnLink<Site, Node>
    & { readonly [Name in keyof Node['pages']]: LinkTo<Site, Node['pages'][Name]> }
type OfData<Data> = Data extends DynamicData<infer Of, string, unknown> ? Of : never
type QueryValues<Query extends QueryDeclaration> = {
    readonly [Name in keyof Query]?: (Query[Name] extends QueryParam<infer Value> ? Value : never) | null
}

/** The href of a link, or an href as it is. */
export function hrefOfLink<Href extends string>(link: Link | Href): LinkHref | Href {
    return typeof link === 'string' ? link : link.href
}

/** The link to `node` under the path `above`, or the function giving it. Untyped, as is what a loop over a tree builds. */
export function linkTo(site: SiteName, node: RouteNode, above: string): object {
    const { data, path } = node
    if (!data) return linkAt(site, node, `${above}${path}`)
    return (of: unknown) => linkAt(site, node, `${above}${pathWith(path, data.encode(of))}`)
}

/** The path with what is written in place of its brackets. Without anything there, a `[[...path]]` leaves no slash. */
function pathWith(path: string, written: string): string {
    return path.replace(/\/(\[+)[^\]]+\]+/, (_, opening: string) => (
        opening === '[[' && written === '' ? '' : `/${written}`
    ))
}

function linkAt(site: SiteName, node: RouteNode, path: string) {
    const under = Object.entries(node.pages).map(([name, below]) => [name, linkTo(site, below, path)] as const)
    return {
        // The frontpage of the site at the root of the app is '', which is no href.
        ...(node.hasPage && pageLink(site, linkHref(path || '/'), node.query)),
        ...Object.fromEntries(under),
    }
}

function pageLink(site: SiteName, href: LinkHref, query: QueryDeclaration): LinkWithQuery<SiteName, QueryDeclaration> {
    return {
        ...bareLink(site, href),
        query: values => {
            const given = Object.entries(query).flatMap(([name, param]) => {
                const value = values[name]
                return value === null || value === undefined ? [] : [param.encodeUrl(value)]
            })
            return bareLink(site, given.length > 0 ? linkHref(`${href}?${given.join('&')}`) : href)
        },
    }
}

function bareLink(site: SiteName, href: LinkHref): Link {
    return {
        [siteOfLink]: site,
        href,
        hash: anchor => bareLink(site, linkHref(`${href}#${encodeURIComponent(anchor)}`)),
    }
}

// The one place an address is said to be a declared page's.
function linkHref(path: string): LinkHref
function linkHref(path: string): AppHref {
    return appHref(path)
}
