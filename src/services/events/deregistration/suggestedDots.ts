import { eventDotRules } from '@/services/events/dotRules'
import type { EventKind } from '@/prisma-generated-pn-types'

const HOUR = 60 * 60 * 1000

/** A place on an event, as far as what giving it up costs goes by it. */
type Place = {
    event: { kind: EventKind, eventStart: Date },
    registrationEnd: Date,
    /** When the place was given to one who waited. Null for one who had it from the start. */
    promotedAt: Date | null,
}

/**
 * The dots suggested for one who asks at `askedAt` to be deregistered: none while asking is free by
 * `eventDotRules.lateDeregistration`, and otherwise those of the event's kind.
 */
export function suggestedDotsOf({ event, registrationEnd, promotedAt }: Place, askedAt: Date): number {
    const free = eventDotRules.lateDeregistration
    const hoursSince = (instant: Date) => (askedAt.getTime() - instant.getTime()) / HOUR
    if (hoursSince(registrationEnd) <= free.freeHoursAfterRegistrationCloses) return 0
    if (-hoursSince(event.eventStart) > free.freeUntilHoursBeforeEvent) return 0
    if (promotedAt && hoursSince(promotedAt) <= free.freeHoursAfterPlaceFromWaitingList) return 0
    return eventDotRules.suggested[event.kind].LATE_DEREGISTRATION
}
