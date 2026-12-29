import TagHeaderItem from '@/components/Event/TagHeaderItem'
import PickedEventTags from '@/components/Event/PickedEventTags'
import EventKindFilter from '@/components/Event/EventKindFilter'
import { eventListLink } from '@/pageKits/events/links'
import type { ReactNode } from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

/**
 * What narrows a list of events, and at the right edge what it is given. On a phone the kinds and the picked tags
 * have a line of their own below the search and the other header items.
 */
export default function EventListHeader({ config, filter, eventTags, archive = false, children }: {
    config: EventPagesConfig,
    filter: EventListFilter,
    eventTags: EventTag[],
    /** Whether the list is the archive rather than the coming events. */
    archive?: boolean,
    children?: ReactNode,
}) {
    const listHref = eventListLink(config, archive)

    return <div className="
        flex items-center w-full gap-[1em]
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
        {config.tagFilter && <TagHeaderItem listHref={listHref} filter={filter} eventTags={eventTags} />}
        {children && <div className="flex items-center ml-auto">{children}</div>}
    </div>
}
