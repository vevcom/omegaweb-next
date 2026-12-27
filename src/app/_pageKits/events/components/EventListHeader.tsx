import TagHeaderItem from '@/components/Event/TagHeaderItem'
import PickedEventTags from '@/components/Event/PickedEventTags'
import EventKindFilter from '@/components/Event/EventKindFilter'
import { narrowedListOf } from '@/pageKits/events/filter'
import type { ReactNode } from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventPages } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

/** The header of a list of events: what narrows the list, and beside it the header items of the page. */
export default function EventListHeader({ pages, filter, eventTags, archive = false, children }: {
    pages: EventPages,
    filter: EventListFilter,
    eventTags: EventTag[],
    /** Whether the list is the archive rather than the coming events. */
    archive?: boolean,
    children: ReactNode,
}) {
    const linkTo = narrowedListOf(pages, archive)

    return <div className="
        flex justify-between items-center w-full gap-[1em]
        max-mobile:flex-wrap
    ">
        <div className="flex flex-wrap items-center gap-[1em]">
            <EventKindFilter pages={pages} linkTo={linkTo} filter={filter} />
            <PickedEventTags linkTo={linkTo} filter={filter} eventTags={eventTags} />
        </div>
        <div className="
            flex items-center gap-[1em]
            max-mobile:ml-auto
        ">
            {pages.config.tagFilter && <TagHeaderItem linkTo={linkTo} filter={filter} eventTags={eventTags} />}
            {children}
        </div>
    </div>
}
