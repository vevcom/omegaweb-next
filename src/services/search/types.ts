import type { SearchCategory } from './constants'
import type { categorySearchContract } from './contract'
import type { AppHref } from '@/lib/sites/href'
import type { SaysRead, ServiceOperation } from '@/services/serviceOperation'
import type { ExpandedImage } from '@/services/images/subservice/types'

export type SearchResult = {
    key: string,
    href: AppHref,
    label: string,
    sublabel?: string,
    /** Shown as the thumbnail. Without one, the category's icon is shown. */
    image: ExpandedImage | null,
}

/**
 * The options of a category by name, each a switch that is off until the user switches it on. The search
 * window draws them, with `label` at the box and `shortLabel` in the line of keys.
 */
export type SearchOptions = Record<string, { label: string, shortLabel: string }>

/** What the `search` operation of every service returns: its rows, and the same rows as results. */
export type SearchReturn<Row> = {
    rows: Row[],
    searchResults: SearchResult[],
}

export type SearchSection = {
    category: SearchCategory,
    results: SearchResult[],
}

/** The `search` operation of a category, as `implementSearchOperation` shapes it. */
export type SearchProvider = ServiceOperation<
    false, SearchReturn<unknown>, typeof categorySearchContract.search.params
> & SaysRead

/**
 * What a site's implementation of `searchAll` is built from: the categories it has pages for, each
 * with the search whose results link to that site's pages. A category not here is not searched.
 */
export type SearchAllFields = {
    providers: Partial<Record<SearchCategory, SearchProvider>>,
}
