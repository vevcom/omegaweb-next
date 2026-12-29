import EventRow from './EventRow'
import SmallEventTag from './SmallEventTag'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import CompanyLogoAndName from '@/components/Company/CompanyLogoAndName'
import { displayTimeUntil } from '@/lib/dates/displayTimeUntil'
import { upcomingRegistrationStart } from '@/services/events/upcomingRegistrationStart'
import React from 'react'
import type { EventExpanded } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    event: EventExpanded
    /** The event pages the card links into, which differ between Omega's site and the career site. */
    config: EventPagesConfig
}

export default function EventCard({ event, config }: PropTypes) {
    const now = new Date()
    const registrationOpens = upcomingRegistrationStart(event.variants, now)

    return <EventRow
        event={event}
        config={config}
        wholeImage
        attendance={event.takesRegistration ? { registered: event.numOfRegistrations, places: event.places } : null}
    >
        {event.company && <CompanyLogoAndName company={event.company} />}
        <div className="flex items-center gap-2 list-none">
            {!event.published && <span className="text-sm font-semibold text-warning">Utkast</span>}
            {showsSeveralKinds(config) && (
                <span className="text-sm text-base-content/70">{eventKinds[event.kind].name}</span>
            )}
            {event.tags.map(tag => (
                <SmallEventTag key={tag.id} eventTag={tag} />
            ))}
        </div>
        {registrationOpens && (
            <p>Påmelding åpner {displayTimeUntil(registrationOpens, now)}</p>
        )}
    </EventRow>
}
