import TagHeaderItem from '@/components/Event/TagHeaderItem'
import PickedEventTags from '@/components/Event/PickedEventTags'
import EventKindFilter from '@/components/Event/EventKindFilter'
import { eventListLink } from '@/pageKits/events/links'
import type { ReactNode } from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

/**
 * The header of a list of events: what narrows the list, and beside it the header items of the page.
 * On a phone what narrows the list has a line of its own below the search and the header items.
 */
export default function EventListHeader({ config, filter, eventTags, archive = false, children }: {
    config: EventPagesConfig,
    filter: EventListFilter,
    eventTags: EventTag[],
    /** Whether the list is the archive rather than the coming events. */
    archive?: boolean,
    children: ReactNode,
}) {
    const listHref = eventListLink(config, archive)

    return <div className="
        flex justify-between items-center w-full gap-[1em]
        max-mobile:contents
    ">
        <div className="
            flex flex-wrap items-center gap-[1em]
            max-mobile:order-last max-mobile:basis-full max-mobile:min-w-0 max-mobile:gap-2
            max-mobile:empty:hidden
        ">
            <EventKindFilter config={config} listHref={listHref} filter={filter} />
            <PickedEventTags listHref={listHref} filter={filter} eventTags={eventTags} />
        </div>
        <div className="
            flex items-center gap-[1em]
            max-mobile:ml-auto
        ">
            {config.tagFilter && <TagHeaderItem listHref={listHref} filter={filter} eventTags={eventTags} />}
            {children}
        </div>
    </div>
}
