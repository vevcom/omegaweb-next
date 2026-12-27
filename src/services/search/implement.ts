import '@ow-server-only'
import { categorySearchContract, searchContract } from './contract'
import { defaultSearchResultLimit, singleCategorySearchResultLimit } from './constants'
import { defineForward, defineSubOperation } from '@/services/serviceOperation'
import { Smorekopp } from '@/services/error'
import type { SearchAuthorizer } from './contract'
import type { SearchCategory } from './constants'
import type { SearchAllFields, SearchOptions, SearchResult, SearchReturn, SearchSection } from './types'
import type { HandingFilter, PrismaPossibleTransaction, SaysRead, ServiceOperation } from '@/services/serviceOperation'
import type { ImplementedEntry, Marked } from '@/services/serviceContract'
import type { Awaitable } from '@/lib/awaitable'

export type SearchFindArgs<
    PrismaWhereFilter extends object | undefined,
    Config = void,
    Options extends SearchOptions = Record<never, never>,
> = {
    prisma: PrismaPossibleTransaction<boolean>,
    /** What to match, trimmed. Empty narrows nothing, so every row is then a match. */
    query: string,
    /** Whether each option the service declares is switched on. */
    options: Switches<Options>,
    /** How many rows at most, or every match when the caller gave no limit. */
    take: number | undefined,
    /** What the authorizer attached, such as the filter of `Require.visibilityFilter()`. */
    prismaWhereFilter: PrismaWhereFilter | undefined,
    /** What the operation was made for, such as the page-kit config of the site searching. */
    config: Config,
}

/**
 * The `search` operation of a service: the rows matching a free text query, for a page narrowing
 * its list, and the same rows as search results, for the global search. Every service implements
 * it with the same params, `query` and an optional `options` and `limit`, so the global search
 * calls them all alike. `find` is the service's own and the one place its matching rule lives, and
 * `toSearchResult` is how the service shows up in the global search. A page passes its search
 * box through as it is and no limit: an empty query narrows nothing, and without a limit every
 * match is returned. The global search always has a query and passes a limit.
 *
 * The operation is made for a config, which `find` and `toSearchResult` get: a service with pages
 * on several sites takes the page-kit config of the site, so the results link to its pages and
 * match only what it shows. A service with nothing to vary takes no config, and is called with `()`.
 *
 * A service whose search can be told to do otherwise declares its `options` in a file the browser may
 * import, gives them here and in `searchCategories`, and types the args of `find` with them.
 *
 * An owner implements `categorySearchContract.search` on the key `search` of its contract and gives
 * that entry, whose authorizer the operation runs. The filter `find` reads is the one its args are typed
 * with, none when they are not, and the authorizer must hand that one.
 */
export function implementSearchOperation<
    Row,
    Mark,
    EntryAuthorizer extends SearchAuthorizer<PrismaWhereFilter>,
    Config = void,
    PrismaWhereFilter extends object | undefined = never,
    Options extends SearchOptions = Record<never, never>,
>(
    search:
        & ImplementedEntry<typeof categorySearchContract.search, Mark, EntryAuthorizer, undefined>
        & HandingFilter<EntryAuthorizer, NoInfer<PrismaWhereFilter>>,
    implementation: SearchImplementation<Row, Config, PrismaWhereFilter, Options>,
): (config: Config) => SearchOperation<Row> & Marked<Mark> {
    return searchOfEntry(search, implementation)
}

/**
 * A site's global search, from its implementation of `searchContract.searchAll`: every category the
 * session may search among `providers`, or only the one asked for, which must be among them. A
 * category the session may not search is left out rather than failing the whole search.
 * It is a forward, so each category's own authorizer judges the one who searches.
 */
export function implementSearchAll<Mark>(
    searchAll: ImplementedEntry<typeof searchContract.searchAll, Mark, SearchAuthorizer, undefined>,
    { providers }: SearchAllFields,
): ServiceOperation<false, SearchSection[], typeof searchContract.searchAll.params> & Marked<Mark> & SaysRead {
    return defineForward(searchAll, {
        // The entry's params are every site's, so the categories of this site are checked here.
        paramsSchema: searchContract.searchAll.params.refine(
            params => !params.category || params.category in providers,
            { message: 'Kategorien finnes ikke i dette søket.', path: ['category'] },
        ),
        forward: async ({ params: { query, categoryOptions = {}, category: only }, enter }) => {
            const limit = only ? singleCategorySearchResultLimit : defaultSearchResultLimit
            const optionsOf: Partial<Record<string, string[]>> = categoryOptions

            const sections = await Promise.all(Object.entries(providers)
                .filter(([category]) => !only || category === only)
                .map(async ([category, provider]): Promise<SearchSection | null> => {
                    try {
                        const params = { query, options: optionsOf[category], limit }
                        const { searchResults } = await enter(provider, { params })
                        return { category: category as SearchCategory, results: searchResults }
                    } catch (error) {
                        if (isRefusal(error)) return null
                        throw error
                    }
                }))
            return sections.filter(section => section !== null)
        },
    })
}

function isRefusal(error: unknown) {
    return error instanceof Smorekopp && (error.errorCode === 'UNAUTHORIZED' || error.errorCode === 'UNAUTHENTICATED')
}

type SearchOperation<Row> =
    & ServiceOperation<false, SearchReturn<Row>, typeof categorySearchContract.search.params>
    & SaysRead

/** An owner's search, as the factory hands it on once its signature has held its authorizer to the filter. */
type ImplementedCategorySearch<Mark, PrismaWhereFilter extends object | undefined> =
    & ImplementedEntry<typeof categorySearchContract.search, Mark, SearchAuthorizer<PrismaWhereFilter>, undefined>
    & HandingFilter<SearchAuthorizer<PrismaWhereFilter>, PrismaWhereFilter>

type Switches<Options extends SearchOptions> = { [Name in keyof Options]: boolean }

type SearchImplementation<
    Row, Config, PrismaWhereFilter extends object | undefined, Options extends SearchOptions
> = {
    options?: Options,
    // Not inferred from here, so a `find` that reads options no one gave is a type error.
    find: (args: SearchFindArgs<PrismaWhereFilter, Config, NoInfer<Options>>) => Awaitable<Row[]>,
    toSearchResult: (row: Row, config: Config) => SearchResult,
}

function searchOfEntry<
    Row, Config, Mark, PrismaWhereFilter extends object | undefined, Options extends SearchOptions
>(
    search: ImplementedCategorySearch<Mark, PrismaWhereFilter>,
    { options, find, toSearchResult }: SearchImplementation<Row, Config, PrismaWhereFilter, Options>,
) {
    return (config: Config) => defineSubOperation(categorySearchContract.search, {
        read: true,
        operation: async (
            { prisma, params }, prismaWhereFilter: PrismaWhereFilter | undefined
        ): Promise<SearchReturn<Row>> => {
            const rows = await find({
                prisma,
                query: params.query,
                options: switchesOf(options, params.options),
                take: params.limit,
                prismaWhereFilter,
                config,
            })
            return { rows, searchResults: rows.map(row => toSearchResult(row, config)) }
        },
    }).implement(search, { ownershipCheck: () => true })
}

// The signature gives the types, which a copy made with Object.fromEntries cannot.
function switchesOf<Options extends SearchOptions>(declared: Options | undefined, on?: string[]): Switches<Options>
function switchesOf(declared: SearchOptions = {}, on: string[] = []): Switches<SearchOptions> {
    return Object.fromEntries(Object.keys(declared).map(name => [name, on.includes(name)]))
}
