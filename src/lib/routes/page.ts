import type { AddressData } from './segments'
import type { QueryParam } from '@/lib/queryParams/queryParam'

/** The search parameters a page reads, by the names its links and its operation have for them. */
export type QueryDeclaration = Readonly<Record<string, QueryParam<unknown>>>

/** The data in the brackets of a path, with the name that stands there. */
export type DynamicData<Of, Name extends string, Param> = AddressData<Of, Param> & { readonly name: Name }
export type AnyData = DynamicData<unknown, string, unknown>

/** One place in the router: a page or a folder, and what is under it. */
export type RouteNode = {
    /** Whether there is a page here. A folder has none, so it is no link. */
    readonly hasPage: boolean,
    /** Where it stands under the node above, as the folders have it: `/[username]`. '' for the same place. */
    readonly path: string,
    readonly data: AnyData | null,
    readonly pages: Readonly<Record<string, RouteNode>>,
    readonly query: QueryDeclaration,
}

/** Pages by name. A page is a member of the link above it, so it cannot have the name of one of a link's own. */
export type Pages = Readonly<Record<string, RouteNode>> & Readonly<Partial<Record<
    'href' | 'query' | 'hash', 'a link has a member of this name, so a page cannot'
>>>
export type None = Record<never, never>

export type Page<Data extends AnyData | null, Below extends Pages, Query extends QueryDeclaration> = {
    readonly hasPage: true,
    readonly path: string,
    readonly data: Data,
    readonly pages: Below,
    readonly query: Query,
}

export type Folder<Data extends AnyData, Below extends Pages> = {
    readonly hasPage: false,
    readonly path: string,
    readonly data: Data,
    readonly pages: Below,
    readonly query: None,
}

// NoInfer, or a page with no pages under it is taken to have any, from the type of the set it is written in.
/**
 * A page, by the name of its folder, and the pages under it. The one that stands where its part is mounted is `/`.
 * `query` declares the search parameters the page reads.
 */
export function page<const Path extends string, Below extends Pages = None, Query extends QueryDeclaration = None>(
    path: FixedPath<Path>, pages?: Below, options?: { query: Query },
): Page<null, NoInfer<Below>, NoInfer<Query>>
export function page(path: string, pages: Pages = {}, options: { query: QueryDeclaration } = { query: {} }): RouteNode {
    return { hasPage: true, path: path === '/' ? '' : `/${path}`, data: null, pages, query: options.query }
}

/**
 * A page whose folder has a name in brackets, which is data:
 * `dynamicPage('[shortName]', by<Committee>().name('shortName'))`. The page gets it as `params.shortName`.
 */
export function dynamicPage<
    const Path extends string,
    Of,
    Param,
    Below extends Pages = None,
    Query extends QueryDeclaration = None,
>(
    path: DynamicPath<Path>, data: AddressData<Of, Param, TextsIn<Path>>, pages?: Below, options?: { query: Query },
): Page<DynamicData<Of, NameIn<Path>, Param>, NoInfer<Below>, NoInfer<Query>>
export function dynamicPage(
    path: string,
    data: AddressData<unknown, unknown>,
    pages: Pages = {},
    options: { query: QueryDeclaration } = { query: {} },
): RouteNode {
    return { hasPage: true, path: `/${path}`, data: { ...data, name: nameIn(path) }, pages, query: options.query }
}

/** As `dynamicPage`, where there are pages under the data and none of its own. */
export function dynamicFolder<const Path extends string, Of, Param, Below extends Pages>(
    path: DynamicPath<Path>, data: AddressData<Of, Param, TextsIn<Path>>, pages: Below,
): Folder<DynamicData<Of, NameIn<Path>, Param>, Below>
export function dynamicFolder(path: string, data: AddressData<unknown, unknown>, pages: Pages): RouteNode {
    return { hasPage: false, path: `/${path}`, data: { ...data, name: nameIn(path) }, pages, query: {} }
}

type NameIn<Path extends string> = Path extends `${string}[${infer Bracketed}]${string}`
    ? (Bracketed extends `${'[' | ''}...${infer Name}` ? Name : Bracketed)
    : never
type TextsIn<Path extends string> = Path extends `${string}[...${string}` ? 'several' : 'one'
type FixedPath<Path extends string> = Path extends `${string}[${string}`
    ? 'what stands in brackets is data: declare it with dynamicPage'
    : FolderPath<Path>
type DynamicPath<Path extends string> = Path extends `${string}]/${string}[${string}`
    ? 'a page has one part that is data, and another stands in a page or a folder under it'
    : (Path extends `${string}[${string}]` ? FolderPath<Path> : 'the last folder has a name in brackets')
type FolderPath<Path extends string> = Path extends '/'
    ? Path
    : (Path extends `/${string}` | '' ? 'a page is named as its folder, without a slash before it' : Path)

function nameIn(path: string): string {
    const name = /\[(?:\.\.\.)?([^[\]]+)\]/.exec(path)?.[1]
    if (name === undefined) throw new Error(`No name in brackets for the data: ${path}`)
    return name
}
