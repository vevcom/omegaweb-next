import { showsSeveralKinds } from './config'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { EventPagesConfig } from './config'
import type { EventListFilter } from './links'
import type { SearchParams } from '@/app/ServerPage'

/**
 * What the visitor has narrowed a list to, from the url: tags where the pages take a tag filter, and
 * kinds where they show several.
 */
export function eventListFilterOf(
    config: EventPagesConfig,
    searchParams: SearchParams,
): Required<EventListFilter> {
    const pickedKinds = QueryParams.eventKinds.decode(searchParams) ?? []
    return {
        tagNames: config.tagFilter ? QueryParams.eventTags.decode(searchParams) : null,
        kinds: showsSeveralKinds(config) ? config.kindsToShow.filter(kind => pickedKinds.includes(kind)) : [],
        search: QueryParams.search.decode(searchParams) ?? '',
    }
}

/** What a list is read with: the filter, with every kind the pages show when none is picked. */
export function eventListParams(config: EventPagesConfig, filter: Required<EventListFilter>) {
    return {
        tags: filter.tagNames,
        kinds: filter.kinds.length ? filter.kinds : config.kindsToShow,
        name: filter.search || undefined,
    }
}

/** The picked items with the item added, or removed when it is among them, for a link that toggles it. */
export function toggled<Item>(items: Item[], item: Item) {
    return items.includes(item) ? items.filter(other => other !== item) : [...items, item]
}
