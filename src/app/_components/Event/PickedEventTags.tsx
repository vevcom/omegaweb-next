import TagLink from './TagLink'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

/** The tags a list of events is narrowed to. Each links to the list without it. */
export default function PickedEventTags({ linkTo, filter, eventTags }: {
    /** The link to the list, narrowed to the filter it is given. */
    linkTo: ReturnType<typeof narrowedListOf>,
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
            <TagLink key={tag.name} tag={tag} filter={filter} linkTo={linkTo} />
        ))}
    </div>
}
