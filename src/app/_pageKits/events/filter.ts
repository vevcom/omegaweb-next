import { showsSeveralKinds } from './config'
import { eventPageKit } from './kit'
import type { EventPages, EventPagesConfig } from './config'
import type { EventListFilter } from './links'

/** The search parameters of a list, as its route reads them. */
type EventListSearch = { eventTags: string[] | null, eventKinds: string[] | null, search: string | null }

/**
 * What the visitor has narrowed a list to, from the url: tags where the pages take a tag filter, and
 * kinds where they show several.
 */
export function eventListFilterOf(
    config: EventPagesConfig,
    { eventTags, eventKinds, search }: EventListSearch,
): Required<EventListFilter> {
    const pickedKinds = eventKinds ?? []
    return {
        tagNames: config.tagFilter ? eventTags : null,
        kinds: showsSeveralKinds(config) ? config.kindsToShow.filter(kind => pickedKinds.includes(kind)) : [],
        search: search ?? '',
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

/** The link to the list of coming events, or to the archive, for what narrows the list it is shown on. */
export function narrowedListOf(pages: EventPages, archive: boolean) {
    const routes = eventPageKit.routes(pages)
    const list = archive ? routes.archive : routes.list
    return ({ tagNames, kinds, search }: EventListFilter) => list.query({
        eventTags: tagNames?.length ? tagNames : null,
        eventKinds: kinds?.length ? kinds : null,
        search: search || null,
    })
}

/** The picked items with the item added, or removed when it is among them, for a link that toggles it. */
export function toggled<Item>(items: Item[], item: Item) {
    return items.includes(item) ? items.filter(other => other !== item) : [...items, item]
}
