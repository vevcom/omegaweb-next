import EventTag from './EventTag'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

/** The tags a list of events is narrowed to. Each links to the list without it. */
export default function PickedEventTags({ linkTo, filter, eventTags }: {
    /** The link to the list, narrowed to the filter it is given. */
    linkTo: ReturnType<typeof narrowedListOf>,
    filter: EventListFilter,
    /** The tags to find the picked ones among. */
    eventTags: EventTagT[],
}) {
    const pickedTagNames = filter.tagNames ?? []

    return <div className="
        flex items-center gap-[1em]
        max-mobile:flex-wrap
        [&_a]:no-underline [&_a]:relative
        [&_a:hover]:after:content-['✖'] [&_a:hover]:after:text-[4em] [&_a:hover]:after:text-base-content
        [&_a:hover]:after:absolute [&_a:hover]:after:left-1/2 [&_a:hover]:after:top-1/2 [&_a:hover]:after:-translate-1/2
    ">
        {eventTags.filter(tag => pickedTagNames.includes(tag.name)).map(tag => <SiteLink
            key={tag.name}
            to={linkTo({ ...filter, tagNames: pickedTagNames.filter(name => name !== tag.name) })}
        >
            <EventTag eventTag={tag} />
        </SiteLink>)}
    </div>
}
