import '@ow-server-only'
import { categorySearchContract, searchContract } from './contract'
import { defaultSearchResultLimit, singleCategorySearchResultLimit } from './constants'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ParseError, Smorekopp } from '@/services/error'
import type { SearchRule } from './contract'
import type { SearchCategory } from './constants'
import type { SearchAllFields, SearchResult, SearchReturn, SearchSection } from './types'
import type {
    AuthorizerGetter, HandingFilter, PrismaPossibleTransaction, ServiceOperation,
} from '@/services/serviceOperation'
import type { ImplementedEntry, Marked } from '@/services/serviceContract'
import type { Awaitable } from '@/lib/awaitable'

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
 * An owner in the contract form implements `categorySearchContract.search` on the key `search` of
 * its contract and gives that entry, whose rule the operation runs. The filter `find` reads is the
 * one its args are typed with, none when they are not, and the rule must hand that one. One not
 * yet moved gives its `authorizer` here instead.
 */
export function implementSearchOperation<Row, Config = void, PrismaWhereFilter extends object | undefined = undefined>(
    config: SearchConfig<Row, Config, PrismaWhereFilter>,
): (config: Config) => SearchOperation<Row>
export function implementSearchOperation<
    Row,
    Mark,
    EntryRule extends SearchRule<PrismaWhereFilter>,
    Config = void,
    PrismaWhereFilter extends object | undefined = never,
>(
    search:
        & ImplementedEntry<typeof categorySearchContract.search, Mark, EntryRule, undefined>
        & HandingFilter<EntryRule, NoInfer<PrismaWhereFilter>>,
    implementation: SearchImplementation<Row, Config, PrismaWhereFilter>,
): (config: Config) => SearchOperation<Row> & Marked<Mark>
export function implementSearchOperation<Row, Config, PrismaWhereFilter extends object | undefined, Mark>(
    configOrEntry:
        | SearchConfig<Row, Config, PrismaWhereFilter>
        | ImplementedCategorySearch<Mark, PrismaWhereFilter>,
    implementation?: SearchImplementation<Row, Config, PrismaWhereFilter>,
) {
    if ('find' in configOrEntry) return searchOfConfig(configOrEntry)
    if (!implementation) {
        throw new Smorekopp('SERVER ERROR', `The search implemented from ${configOrEntry.name} was given no implementation.`)
    }
    return searchOfEntry(configOrEntry, implementation)
}

/**
 * A site's global search, from its implementation of `searchContract.searchAll`: every category the
 * session may search among `providers`, or only the one asked for, which must be among them. A
 * category the session may not search is left out rather than failing the whole search.
 */
export function implementSearchAll<Mark>(
    searchAll: ImplementedEntry<typeof searchContract.searchAll, Mark, SearchRule, undefined>,
    { providers }: SearchAllFields,
) {
    const paramsOfThisSearch = searchContract.searchAll.params.refine(
        params => !params.category || params.category in providers,
        { message: 'Kategorien finnes ikke i dette søket.', path: ['category'] },
    )

    return defineSubOperation(searchContract.searchAll, {
        operation: async ({ params }) => {
            const searched = Object.entries(providers)
                .filter(([category]) => !params.category || category === params.category)
                .map(([category, provider]) => ({ category: category as SearchCategory, provider }))
            const limit = params.category ? singleCategorySearchResultLimit : defaultSearchResultLimit

            const sections = await Promise.all(searched.map(async ({
                category, provider
            }): Promise<SearchSection | null> => {
                try {
                    const { searchResults } = await provider({ params: { query: params.query, limit } })
                    return { category, results: searchResults }
                } catch (error) {
                    if (
                        error instanceof Smorekopp &&
                        (error.errorCode === 'UNAUTHORIZED' || error.errorCode === 'UNAUTHENTICATED')
                    ) return null
                    throw error
                }
            }))
            return sections.filter(section => section !== null)
        },
    }).implement(searchAll, {
        // The search owns no resource of its own; the categories' searches guard theirs.
        ownershipCheck: () => true,
        // The entry's params are every site's, so the categories of this site are checked here.
        beforeRun: ({ params }) => {
            const parse = paramsOfThisSearch.safeParse(params)
            if (!parse.success) throw new ParseError(parse, 'params')
        },
    })
}

type SearchOperation<Row> = ServiceOperation<false, SearchReturn<Row>, typeof categorySearchContract.search.params>

/** An owner's search, as the factory hands it on once the overload has held its rule to the filter. */
type ImplementedCategorySearch<Mark, PrismaWhereFilter extends object | undefined> =
    & ImplementedEntry<typeof categorySearchContract.search, Mark, SearchRule<PrismaWhereFilter>, undefined>
    & HandingFilter<SearchRule<PrismaWhereFilter>, PrismaWhereFilter>

type SearchImplementation<Row, Config, PrismaWhereFilter extends object | undefined> = {
    find: (args: SearchFindArgs<PrismaWhereFilter, Config>) => Awaitable<Row[]>,
    toSearchResult: (row: Row, config: Config) => SearchResult,
}

type SearchConfig<Row, Config, PrismaWhereFilter extends object | undefined> = {
    authorizer: AuthorizerGetter<
        boolean, typeof categorySearchContract.search.params, undefined, undefined, PrismaWhereFilter | undefined
    >,
} & SearchImplementation<Row, Config, PrismaWhereFilter>

function searchOfConfig<Row, Config, PrismaWhereFilter extends object | undefined>({
    authorizer,
    find,
    toSearchResult,
}: SearchConfig<Row, Config, PrismaWhereFilter>) {
    return (config: Config) => defineOperation({
        paramsSchema: categorySearchContract.search.params,
        authorizer,
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<SearchReturn<Row>> => {
            const rows = await find({
                prisma,
                query: params.query,
                take: params.limit,
                prismaWhereFilter,
                config,
            })
            return { rows, searchResults: rows.map(row => toSearchResult(row, config)) }
        },
    })
}

function searchOfEntry<Row, Config, Mark, PrismaWhereFilter extends object | undefined>(
    search: ImplementedCategorySearch<Mark, PrismaWhereFilter>,
    { find, toSearchResult }: SearchImplementation<Row, Config, PrismaWhereFilter>,
) {
    return (config: Config) => defineSubOperation(categorySearchContract.search, {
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
