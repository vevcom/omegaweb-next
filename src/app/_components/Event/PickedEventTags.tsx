import TagLink from './TagLink'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventLinks, EventListFilter } from '@/pageKits/events/links'

/** The tags a list of events is narrowed to. Each links to the list without it. */
export default function PickedEventTags({ listHref, filter, eventTags }: {
    /** The link to the list, narrowed to the filter it is given. */
    listHref: EventLinks['list'],
    filter: EventListFilter,
    /** The tags to find the picked ones among. */
    eventTags: EventTag[],
}) {
    const pickedTags = eventTags.filter(tag => filter.tagNames?.includes(tag.name))
    if (!pickedTags.length) return null
    return <div className="
        flex items-center gap-[1em]
        max-mobile:flex-wrap
    ">
        {pickedTags.map(tag => (
            <TagLink key={tag.name} tag={tag} filter={filter} listHref={listHref} />
        ))}
    </div>
}
