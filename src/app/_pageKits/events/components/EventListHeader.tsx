import TagHeaderItem from '@/components/Event/TagHeaderItem'
import PickedEventTags from '@/components/Event/PickedEventTags'
import EventKindFilter from '@/components/Event/EventKindFilter'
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
    return <div className="
        flex justify-between items-center w-full gap-[1em]
        max-mobile:flex-wrap
    ">
        <div className="flex flex-wrap items-center gap-[1em]">
            <EventKindFilter pages={pages} filter={filter} archive={archive} />
            <PickedEventTags pages={pages} filter={filter} eventTags={eventTags} archive={archive} />
        </div>
        <div className="
            flex items-center gap-[1em]
            max-mobile:ml-auto
        ">
            {pages.config.tagFilter && (
                <TagHeaderItem pages={pages} filter={filter} eventTags={eventTags} archive={archive} />
            )}
            {children}
        </div>
    </div>
}
