'use client'
import EventCard from '@/components/Event/EventCard'
import { Paging } from '@/components/Paging/Paging'
import { EventArchivePaging } from '@/contexts/paging/EventArchivePaging'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    config: EventPagesConfig
}

export default function EventArchiveList({ config }: PropTypes) {
    return (
        <div className="row-list">
            <Paging.EndlessScroll
                loadingInfoClassName="text-base-content/80"
                paging={EventArchivePaging}
                emptyText="Ingen arrangementer å vise."
                renderer={event =>
                    <EventCard key={event.id} event={event} config={config} />
                } />
        </div>
    )
}
