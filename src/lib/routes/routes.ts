import { linkTo } from './link'
import { Site } from '@/lib/sites/site'
import type { LinkTo, OwnLink } from './link'
import type { AnyData, DynamicData, None, Pages, QueryDeclaration, RouteNode } from './page'
import type { SiteName } from '@/lib/sites/site'
import type { QueryParam } from '@/lib/queryParams/queryParam'

const placed: unique symbol = Symbol('placed')
const addresses: unique symbol = Symbol('addresses')

/** Where a part of a site stands. Plain data, so a page kit passes it on to client components. */
export type Mount<OnSite extends SiteName = SiteName> = {
    site: OnSite,
    /** The path under the site's top, such as `/committees`. '' for the top itself. */
    mount: '' | `/${string}`,
}

/** Params or search parameters as Next names them, decoded. */
export type RawParams = Record<string, string | string[] | undefined>

/** A page or a folder where it stands, as serverLayout takes it: what its address gives. */
export type LayoutRoute<Params extends object> = {
    readonly [placed]: ParamsReader<Params>,
}

/** A page where it stands, as serverPage takes it. */
export type PageRoute<Params extends object, Search> = {
    readonly [placed]: ParamsReader<Params> & {
        readonly node: { readonly hasPage: true },
        readSearch(raw: RawParams): Search,
    },
}
type ParamsReader<Params> = {
    readonly address: string,
    readParams(raw: RawParams): Params | null,
}

/** The router of one part of a site: every page in it, as a link and as the page's own route. */
export type Routes<OnSite extends SiteName, Below extends Pages> =
    & { readonly [Name in keyof Below]: Entry<OnSite, Below[Name]> }
    & { readonly [addresses]: string[] }

/**
 * A page with no data above it. It is a link, or the function giving one, and also the route its page takes. A
 * page under one named by data is only a route here, and a link once the data is given.
 */
type Entry<OnSite extends SiteName, Node extends RouteNode> = Node['data'] extends AnyData
    ? LinkTo<OnSite, Node> & RouteTo<Node>
    : OwnLink<OnSite, Node> & Placed<Node, None> & {
        readonly [Name in keyof Node['pages']]: Entry<OnSite, Node['pages'][Name]>
    }

type RouteTo<Node extends RouteNode, Above extends object = None> =
    & Placed<Node, ParamsUnder<Above, Node>>
    & { readonly [Name in keyof Node['pages']]: RouteTo<Node['pages'][Name], ParamsUnder<Above, Node>> }

type Placed<Node extends RouteNode, Params> = {
    readonly [placed]: ParamsReader<Params> & {
        readonly node: Node,
        readSearch(raw: RawParams): SearchOf<Node['query']>,
    },
}

type ParamsUnder<Above, Node extends RouteNode> = Node['data'] extends DynamicData<never, infer Name, infer Param>
    ? { [Key in keyof Above | Name]: Key extends keyof Above ? Above[Key] : Param }
    : Above
type SearchOf<Query extends QueryDeclaration> = {
    [Name in keyof Query]: (Query[Name] extends QueryParam<infer Value> ? Value : never) | null
}

/**
 * The name of each page of a part, as its links have it: `event`, and `event.attendance` for one under it. A folder
 * without a page has none.
 */
export type PageName<Part> = { [Name in keyof Part & string]: NamesFrom<Name, NodeOf<Part[Name]>> }[keyof Part & string]
type NamesFrom<Name extends string, Node> = Node extends RouteNode
    ? (Node['hasPage'] extends true ? Name : never) | NamesUnder<Name, Node['pages']>
    : never
// Of what may be any pages, as in the body of a generic function, the names have no end.
type NamesUnder<Name extends string, Below> = string extends keyof Below
    ? string
    : { [Under in keyof Below & string]: NamesFrom<`${Name}.${Under}`, Below[Under]> }[keyof Below & string]
type NodeOf<Page> = Page extends { readonly [placed]: { readonly node: infer Node } } ? Node : never
type EntryNamed<Part, Name> = Name extends keyof Part
    ? Part[Name]
    : (Name extends `${infer First}.${infer Rest}` ? EntryNamed<Part[First & keyof Part], Rest> : never)

/** What the page with a name gets of its address. */
export type ParamsNamed<Part, Name> = EntryNamed<Part, Name> extends LayoutRoute<infer Params> ? Params : never
/** The search parameters the page with a name declares. */
export type SearchNamed<Part, Name> = EntryNamed<Part, Name> extends PageRoute<object, infer Search> ? Search : never

/**
 * Declares every page of one part of a site, in the `routes.ts` beside them, at the path of the site they are
 * mounted at. Every link to them and what each page gets of its address come from it. A page kit is
 * made from a function that calls it, see `PageKit`.
 */
export function routes<const OnSite extends SiteName, Below extends Pages>(
    mount: Mount<OnSite>, pages: Below,
): Routes<OnSite, Below>
export function routes({ site, mount }: Mount, pages: RouteNode['pages']): object {
    const at = { site, path: Site.of(site).pagesPath(mount), data: [] }
    return {
        [addresses]: Object.values(pages).flatMap(node => addressesOf(node, at.path)),
        ...entriesUnder(pages, at),
    }
}

/** The route of the page with a name. */
export function routeNamed<Part extends object, Name extends PageName<Part>>(
    part: Part, name: Name,
): PageRoute<ParamsNamed<Part, Name>, SearchNamed<Part, Name>>
export function routeNamed(part: object, name: string): PageRoute<object, unknown> {
    const entry = name.split('.').reduce<unknown>((above, member) => (
        (typeof above === 'object' && above !== null) || typeof above === 'function' ? Reflect.get(above, member) : null
    ), part)
    if (!isPageRoute(entry)) throw new Error(`No page is named ${name}`)
    return entry
}

/** What stands in the address of a page, or of a layout at its folder. Null when a part cannot be read. */
export function paramsOf<Params extends object>(route: LayoutRoute<Params>, raw: RawParams): Params | null {
    return route[placed].readParams(raw)
}

/** The search parameters a page declares, each null when it is not given. */
export function searchOf<Search>(route: PageRoute<object, Search>, raw: RawParams): Search {
    return route[placed].readSearch(raw)
}

/** The address of every page of a part, its data in brackets as the folders have it. Null for what is no part. */
export function addressesOfRoutes(part: unknown): string[] | null {
    return isPart(part) ? part[addresses] : null
}

/** The address of a page or a folder, its data in brackets as the folders have it. Null for what is no route. */
export function addressOfRoute(route: unknown): string | null {
    return isRoute(route) ? route[placed].address : null
}

function isPart(part: unknown): part is Routes<SiteName, Pages> {
    return typeof part === 'object' && part !== null && addresses in part
}

function isPageRoute(route: unknown): route is PageRoute<object, unknown> {
    return isRoute(route) && route[placed].node.hasPage
}

function isRoute(route: unknown): route is Placed<RouteNode, object> {
    return route !== null && (typeof route === 'object' || typeof route === 'function') && placed in route
}

/** Where a node stands: under the path of the one above it, with the data of all of them. */
type Above = { site: SiteName, path: string, data: AnyData[] }

function entriesUnder(pages: RouteNode['pages'], above: Above) {
    return Object.fromEntries(Object.entries(pages).map(([name, node]) => [name, entryOf(node, above)]))
}

function entryOf(node: RouteNode, above: Above): object {
    const at = {
        site: above.site,
        path: `${above.path}${node.path}`,
        data: node.data ? [...above.data, node.data] : above.data,
    }
    const link = above.data.length === 0 ? linkTo(at.site, node, above.path) : {}
    // Defined and not assigned, since the link may be a function, whose own `name` cannot be assigned.
    return Object.defineProperties(link, Object.getOwnPropertyDescriptors({
        ...entriesUnder(node.pages, at),
        [placed]: placedAt(node, at),
    }))
}

function placedAt(node: RouteNode, { path, data }: Above): Placed<RouteNode, object>[typeof placed] {
    return {
        node,
        address: path || '/',
        readParams: raw => {
            const params = data.map(({ name, decode }) => [name, decode(textsIn(raw, name, path))] as const)
            return params.some(([, param]) => param === null) ? null : Object.fromEntries(params)
        },
        readSearch: raw => Object.fromEntries(
            Object.entries(node.query).map(([name, param]) => [name, param.decode(raw)])
        ),
    }
}

/** What stands in the brackets with a name. A page given the route of another stands in a folder with other names there. */
function textsIn(raw: RawParams, name: string, address: string): string[] {
    const given = raw[name]
    if (given !== undefined) return typeof given === 'string' ? [given] : given
    if (address.includes(`[[...${name}]]`)) return []
    throw new Error(`The page has another route than its folder: no [${name}] for ${address}`)
}

function addressesOf(node: RouteNode, above: string): string[] {
    const path = `${above}${node.path}`
    return [
        ...(node.hasPage ? [path || '/'] : []),
        ...Object.values(node.pages).flatMap(below => addressesOf(below, path)),
    ]
}
