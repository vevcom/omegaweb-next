import EventRow from '@/components/Event/EventRow'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import type { UpcomingRegistrationOfUser } from '@/services/events/registration/types'
import type { EventPages } from '@/pageKits/events/config'

type PropTypes = {
    registration: UpcomingRegistrationOfUser
    /** The event pages the row links into. */
    pages: EventPages
}

export default function UpcomingRegistrationRow({ registration, pages }: PropTypes) {
    const { event, variant } = registration

    return (
        <EventRow event={event} pages={pages}>
            <p>
                {showsSeveralKinds(pages.config) && <>{eventKinds[event.kind].name} · </>}
                {event._count.variants > 1 && <>{variant.name} · </>}
                {registration.onWaitingList
                    ? <span className="text-warning">På venteliste</span>
                    : <span className="text-success">Påmeldt</span>}
            </p>
        </EventRow>
    )
}
