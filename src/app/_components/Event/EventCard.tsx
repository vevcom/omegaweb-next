import SmallEventTag from './SmallEventTag'
import { eventRowTime, shortMonths } from './eventRowTime'
import { eventLinks } from '@/pageKits/events/links'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import Image from '@/components/Image/Image'
import CompanyLogoAndName from '@/components/Company/CompanyLogoAndName'
import { osloDateTime } from '@/lib/dates/oslo'
import { displayTimeUntil } from '@/lib/dates/displayTimeUntil'
import { upcomingRegistrationStart } from '@/services/events/upcomingRegistrationStart'
import SiteLink from '@/components/SiteLink/SiteLink'
import React from 'react'
import type { EventExpanded } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    event: EventExpanded
    /** The event pages the card links into, which differ between Omega's site and the career site. */
    config: EventPagesConfig
}

export default function EventCard({ event, config }: PropTypes) {
    const attendanceRatio = event.places > 0 ? event.numOfRegistrations / event.places : 0
    const attendance = `${Math.max(0, Math.min(attendanceRatio, 1)) * 100}%`
    const now = new Date()
    const registrationOpens = upcomingRegistrationStart(event.variants, now)
    const time = eventRowTime(event)
    const registered = event.takesRegistration && `${event.numOfRegistrations} / ${event.places}`

    return <SiteLink href={eventLinks(config).event(event)} className="list-row">
        <div className="list-row-thumb list-row-thumb-contain">
            {event.coverImage.image && (
                <Image width={200} image={event.coverImage.image} />
            )}
        </div>

        <div className="list-row-lead">
            <b>{osloDateTime(event.eventStart).day}</b>
            <span>{shortMonths[osloDateTime(event.eventStart).month - 1]}</span>
        </div>

        <div className="list-row-main">
            <h2>{event.name}</h2>
            {/* The place is last, since it is the one that may be cut off. */}
            <p className="list-row-details">{[time, registered, event.location].filter(Boolean).join(' · ')}</p>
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
        </div>

        <div className="list-row-meta">
            {event.location && <span>{event.location}</span>}
            <span className="whitespace-normal!">{time}</span>
            {registered && <span className="text-base-content font-medium">{registered}</span>}
        </div>

        {event.takesRegistration && (
            <div className="list-row-bar">
                <div style={{ width: attendance }}></div>
            </div>
        )}
    </SiteLink>
}
