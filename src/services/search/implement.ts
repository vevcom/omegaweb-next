import '@ow-server-only'
import { categorySearchContract, searchContract } from './contract'
import { defaultSearchResultLimit, singleCategorySearchResultLimit } from './constants'
import { defineSubOperation } from '@/services/serviceOperation'
import { ParseError, Smorekopp } from '@/services/error'
import type { SearchAuthorizer } from './contract'
import type { SearchCategory } from './constants'
import type { SearchAllFields, SearchProvider, SearchResult, SearchReturn, SearchSection } from './types'
import type { HandingFilter, PrismaPossibleTransaction, ServiceOperation } from '@/services/serviceOperation'
import type { ImplementedEntry, Marked } from '@/services/serviceContract'
import type { Awaitable } from '@/lib/awaitable'
import type { SessionMaybeUser } from '@/auth/session/Session'

export type SearchFindArgs<PrismaWhereFilter extends object | undefined, Config = void> = {
    prisma: PrismaPossibleTransaction<boolean>,
    /** What to match, trimmed. Empty narrows nothing, so every row is then a match. */
    query: string,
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
 * it with the same params, `query` and an optional `limit`, so the global search calls them all
 * alike. `find` is the service's own and the one place its matching rule lives, and
 * `toSearchResult` is how the service shows up in the global search. A page passes its search
 * box through as it is and no limit: an empty query narrows nothing, and without a limit every
 * match is returned. The global search always has a query and passes a limit.
 *
 * The operation is made for a config, which `find` and `toSearchResult` get: a service with pages
 * on several sites takes the page-kit config of the site, so the results link to its pages and
 * match only what it shows. A service with nothing to vary takes no config, and is called with `()`.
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
>(
    search:
        & ImplementedEntry<typeof categorySearchContract.search, Mark, EntryAuthorizer, undefined>
        & HandingFilter<EntryAuthorizer, NoInfer<PrismaWhereFilter>>,
    implementation: SearchImplementation<Row, Config, PrismaWhereFilter>,
): (config: Config) => SearchOperation<Row> & Marked<Mark> {
    return searchOfEntry(search, implementation)
}

/**
 * A site's global search, from its implementation of `searchContract.searchAll`: every category the
 * session may search among `providers`, or only the one asked for, which must be among them. A
 * category the session may not search is left out rather than failing the whole search.
 *
 * It is an operation with no body: it enters each category's search with the session it was itself
 * entered with, and its `internalCall` is an internal call of each. It refuses a `caller`, which only
 * serviceOperation.ts can open for the entry's authorizer to judge.
 */
export function implementSearchAll<Mark>(
    searchAll: ImplementedEntry<typeof searchContract.searchAll, Mark, SearchAuthorizer, undefined>,
    fields: SearchAllFields,
): ServiceOperation<false, SearchSection[], typeof searchContract.searchAll.params> & Marked<Mark>
// The signature above gives the mark, which no value holds.
export function implementSearchAll(
    { authorizer }: ImplementedEntry<typeof searchContract.searchAll, unknown, SearchAuthorizer, undefined>,
    { providers }: SearchAllFields,
): ServiceOperation<false, SearchSection[], typeof searchContract.searchAll.params> {
    // The entry's params are every site's, so the categories of this site are checked here.
    const paramsOfThisSearch = searchContract.searchAll.params.refine(
        params => !params.category || params.category in providers,
        { message: 'Kategorien finnes ikke i dette søket.', path: ['category'] },
    )

    const sectionsOf = async (unparsed: unknown, search: SearchOneCategory) => {
        const parse = paramsOfThisSearch.safeParse(unparsed)
        if (!parse.success) throw new ParseError(parse, 'params')
        const { query, category: only } = parse.data
        const limit = only ? singleCategorySearchResultLimit : defaultSearchResultLimit

        const sections = await Promise.all(Object.entries(providers)
            .filter(([category]) => !only || category === only)
            .map(async ([category, provider]): Promise<SearchSection | null> => {
                try {
                    const { searchResults } = await search(provider, { query, limit })
                    return { category: category as SearchCategory, results: searchResults }
                } catch (error) {
                    if (
                        error instanceof Smorekopp &&
                        (error.errorCode === 'UNAUTHORIZED' || error.errorCode === 'UNAUTHENTICATED')
                    ) return null
                    throw error
                }
            }))
        return sections.filter(section => section !== null)
    }

    const enterSearchAll = async ({ params, prisma, session }: SearchAllArgs & { session?: SessionMaybeUser }) => {
        if (!session) throw new Smorekopp('SERVER ERROR', 'The global search is entered with a session alone.')
        const authResult = authorizer.data({}).auth(session)
        if (!authResult.authorized) throw new Smorekopp(authResult.failureStatus, authResult.getErrorMessage)

        return sectionsOf(params, (provider, categoryParams) => provider({ params: categoryParams, prisma, session }))
    }
    enterSearchAll.internalCall = ({ params, prisma }: SearchAllArgs) =>
        sectionsOf(params, (provider, categoryParams) => provider.internalCall({ params: categoryParams, prisma }))
    enterSearchAll.paramsSchema = searchContract.searchAll.params

    return enterSearchAll
}

/** Unparsed, since an action hands on what the browser sent. */
type SearchAllArgs = { params?: unknown, prisma?: PrismaPossibleTransaction<false> }

type SearchOneCategory = (
    provider: SearchProvider, params: { query: string, limit: number }
) => ReturnType<SearchProvider>

type SearchOperation<Row> = ServiceOperation<false, SearchReturn<Row>, typeof categorySearchContract.search.params>

/** An owner's search, as the factory hands it on once its signature has held its authorizer to the filter. */
type ImplementedCategorySearch<Mark, PrismaWhereFilter extends object | undefined> =
    & ImplementedEntry<typeof categorySearchContract.search, Mark, SearchAuthorizer<PrismaWhereFilter>, undefined>
    & HandingFilter<SearchAuthorizer<PrismaWhereFilter>, PrismaWhereFilter>

type SearchImplementation<Row, Config, PrismaWhereFilter extends object | undefined> = {
    find: (args: SearchFindArgs<PrismaWhereFilter, Config>) => Awaitable<Row[]>,
    toSearchResult: (row: Row, config: Config) => SearchResult,
}

function searchOfEntry<Row, Config, Mark, PrismaWhereFilter extends object | undefined>(
    search: ImplementedCategorySearch<Mark, PrismaWhereFilter>,
    { find, toSearchResult }: SearchImplementation<Row, Config, PrismaWhereFilter>,
) {
    return (config: Config) => defineSubOperation(categorySearchContract.search, {
        read: true,
        operation: async (
            { prisma, params }, prismaWhereFilter: PrismaWhereFilter | undefined
        ): Promise<SearchReturn<Row>> => {
            const rows = await find({
                prisma,
                query: params.query,
                take: params.limit,
                prismaWhereFilter,
                config,
            })
            return { rows, searchResults: rows.map(row => toSearchResult(row, config)) }
        },
    }).implement(search, { ownershipCheck: () => true })
}
