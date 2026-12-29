import CompanyEarlierEvents from './CompanyEarlierEvents'
import { earlierEventsPageSize } from './readCompanyEvents'
import { texts } from './texts'
import { usePickText } from '#pickText'
import EventCard from '@/components/Event/EventCard'
import { EventArchivePaging } from '@/contexts/paging/EventArchivePaging'
import { Paging } from '@/components/Paging/Paging'
import { eventHomePages } from '@/pageKits/events/homePages'
import { eventKinds } from '@/services/events/kinds'
import type { readCompanyEvents } from './readCompanyEvents'

type PropTypes = {
    eventsOfKinds: Awaited<ReturnType<typeof readCompanyEvents>>,
}

/** A section per kind, each event linked to on the home pages of its kind. */
export default function CompanyEvents({ eventsOfKinds }: PropTypes) {
    const pickText = usePickText()

    return eventsOfKinds.map(({ kind, coming, earlier, earlierDetails }) => (
        <section key={kind} className="
            flex flex-col gap-4 p-8 bg-base-200 border border-careers-line
            max-mobile:p-6
        ">
            <h2 className="text-l text-careers-navy">{pickText(eventKinds[kind].nameText)}</h2>
            {coming.length > 0 && <>
                <h3 className="text-m">{pickText(texts.upcoming)}</h3>
                <div className="row-list">
                    {coming.map(event => <EventCard key={event.id} event={event} config={eventHomePages[kind]} />)}
                </div>
            </>}
            {earlier.length > 0 && <>
                <h3 className="text-m">{pickText(texts.earlier)}</h3>
                <Paging.Provider
                    paging={EventArchivePaging}
                    serverRenderedData={earlier}
                    startPage={{ page: 0, pageSize: earlierEventsPageSize }}
                    details={earlierDetails}
                >
                    <CompanyEarlierEvents config={eventHomePages[kind]} />
                </Paging.Provider>
            </>}
        </section>
    ))
}
