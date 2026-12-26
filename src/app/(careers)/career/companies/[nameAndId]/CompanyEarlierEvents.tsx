'use client'
import EventCard from '@/components/Event/EventCard'
import { Paging } from '@/components/Paging/Paging'
import { EventArchivePaging } from '@/contexts/paging/EventArchivePaging'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    /** The home pages of the kind, which the cards link into. */
    config: EventPagesConfig,
}

/** The earlier events of one kind, on a button since the sections of the other kinds follow below. */
export default function CompanyEarlierEvents({ config }: PropTypes) {
    return <Paging.LoadMore
        paging={EventArchivePaging}
        renderer={event => <EventCard key={event.id} event={event} config={config} />}
        wrapper={children => <div className="row-list">{children}</div>}
    />
}
