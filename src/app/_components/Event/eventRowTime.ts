import { osloDateTime } from '@/lib/dates/oslo'
import { hasNoTime } from '@/services/events/setupChecks'

export const shortMonths = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des']

/** When the event is, beside the day it starts, which its row shows on its own. */
export function eventRowTime(event: { eventStart: Date, eventEnd: Date }) {
    if (hasNoTime(event)) return 'Tiden er ikke satt'
    const start = osloDateTime(event.eventStart)
    const end = osloDateTime(event.eventEnd)
    if (start.hasSame(end, 'day')) return `${start.toFormat('HH:mm')}–${end.toFormat('HH:mm')}`
    return `${start.toFormat('HH:mm')} – ${end.day}.\u00a0${shortMonths[end.month - 1]}\u00a0${end.toFormat('HH:mm')}`
}
