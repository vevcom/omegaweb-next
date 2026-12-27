import Image from '@/components/Image/Image'
import { eventRowTime, shortMonths } from '@/components/Event/eventRowTime'
import { eventLinks } from '@/pageKits/events/links'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import { osloDateTime } from '@/lib/dates/oslo'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { UpcomingRegistrationOfUser } from '@/services/events/registration/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    registration: UpcomingRegistrationOfUser
    /** The event pages the row links into. */
    config: EventPagesConfig
}

export default function UpcomingRegistrationRow({ registration, config }: PropTypes) {
    const { event, variant } = registration
    const start = osloDateTime(event.eventStart)
    const time = eventRowTime(event)

    return (
        <SiteLink href={eventLinks(config).event(event)} className="list-row">
            <div className="list-row-thumb">
                {event.coverImage.image && (
                    <Image width={200} image={event.coverImage.image} />
                )}
            </div>

            <div className="list-row-lead">
                <b>{start.day}</b>
                <span>{shortMonths[start.month - 1]}</span>
            </div>

            <div className="list-row-main">
                <h2>{event.name}</h2>
                <p className="list-row-details">{[time, event.location].filter(Boolean).join(' · ')}</p>
                <p>
                    {showsSeveralKinds(config) && <>{eventKinds[event.kind].name} · </>}
                    {event._count.variants > 1 && <>{variant.name} · </>}
                    {registration.onWaitingList
                        ? <span className="text-warning">På venteliste</span>
                        : <span className="text-success">Påmeldt</span>}
                </p>
            </div>

            <div className="list-row-meta">
                {event.location && <span>{event.location}</span>}
                <span className="whitespace-normal!">{time}</span>
            </div>
        </SiteLink>
    )
}
