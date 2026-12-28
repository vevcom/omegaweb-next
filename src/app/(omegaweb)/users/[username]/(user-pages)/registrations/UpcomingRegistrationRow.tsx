import EventRow from '@/components/Event/EventRow'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import { displaySlot } from '@/services/events/slots/display'
import type { UpcomingRegistrationOfUser } from '@/services/events/registration/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    registration: UpcomingRegistrationOfUser
    /** The event pages the row links into. */
    config: EventPagesConfig
}

export default function UpcomingRegistrationRow({ registration, config }: PropTypes) {
    const { event, variant, slot } = registration

    return (
        <EventRow event={event} config={config}>
            <p>
                {showsSeveralKinds(config) && <>{eventKinds[event.kind].name} · </>}
                {event._count.variants > 1 && <>{variant.name} · </>}
                {registration.onWaitingList
                    ? <span className="text-warning">På venteliste</span>
                    : <span className="text-success">Påmeldt</span>}
            </p>
            {slot && <p>Tidsluke: <strong>{displaySlot(slot)}</strong></p>}
        </EventRow>
    )
}
