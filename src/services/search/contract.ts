import { searchParamsFieldSchemas } from './schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { SearchSection } from './types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'

/**
 * The global search of a site, which a site implements with the categories it has pages for, see
 * `implementSearchAll`.
 */
export const searchContract = defineSubContract('search', {
    // The global search has nothing to show without text to search for.
    searchAll: {
        params: searchParamsFieldSchemas.pick({
            query: true,
            categoryOptions: true,
            category: true,
        }).extend({
            query: searchParamsFieldSchemas.shape.query.min(1),
        }),
        returns: returns<SearchSection[]>(),
    },
})

/**
 * The search of a category, which every service the global search covers implements, see
 * `implementSearchOperation`. An empty query narrows nothing, so a page can pass its search box
 * through as it is.
 */
export const categorySearchContract = defineSubContract('categorySearch', {
    search: {
        params: searchParamsFieldSchemas.pick({
            query: true,
            options: true,
            limit: true,
        }),
    },
})

/** The authorizer an owner gives a search: one that needs no data, and hands the search the filter it reads or none. */
export type SearchAuthorizer<PrismaWhereFilter extends object | undefined = never> =
    RequireBuilder<Record<never, never>, PrismaWhereFilter, UserGuaranteeOption, UserGuaranteeOption>
