import { eventRowTime } from './eventRowTime'
import { eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import Image from '@/components/Image/Image'
import { osloDateTime } from '@/lib/dates/oslo'
import { shortMonths } from '@/lib/dates/shortMonths'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { ReactNode } from 'react'
import type { EventExpanded } from '@/services/events/types'
import type { EventPages } from '@/pageKits/events/config'

type PropTypes = {
    event: Pick<EventExpanded, 'id' | 'kind' | 'name' | 'eventStart' | 'eventEnd' | 'location' | 'coverImage'>,
    /** The event pages the row links into, which differ between Omega's site and the career site. */
    pages: EventPages,
    /** Shows the whole cover image, where it otherwise fills its square. */
    wholeImage?: boolean,
    /** Says how many of the places are taken, also as a bar under the row. */
    attendance?: { registered: number, places: number } | null,
    /** What the row says under the name of the event. */
    children: ReactNode,
}

/** An event in a list: its image, the day it starts, its name and when and where it is. */
export default function EventRow({ event, pages, wholeImage = false, attendance = null, children }: PropTypes) {
    const start = osloDateTime(event.eventStart)
    const time = eventRowTime(event)
    const registered = attendance && `${attendance.registered} / ${attendance.places}`

    return <SiteLink to={eventRoutesFrom(pages, event).event(event)} className="list-row">
        <div className={wholeImage ? 'list-row-thumb list-row-thumb-contain' : 'list-row-thumb'}>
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
            {/* The place is last, since it is the one that may be cut off. */}
            <p className="list-row-details">{[time, registered, event.location].filter(Boolean).join(' · ')}</p>
            {children}
        </div>

        <div className="list-row-meta">
            {event.location && <span>{event.location}</span>}
            <span className="whitespace-normal!">{time}</span>
            {registered && <span className="text-base-content font-medium">{registered}</span>}
        </div>

        {attendance && (
            <div className="list-row-bar">
                <div style={{ width: `${shareTaken(attendance) * 100}%` }}></div>
            </div>
        )}
    </SiteLink>
}

function shareTaken({ registered, places }: { registered: number, places: number }) {
    return places > 0 ? Math.max(0, Math.min(registered / places, 1)) : 0
}
