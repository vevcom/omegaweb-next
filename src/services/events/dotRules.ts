import type { DotPunishment } from './registration/types'
import type { EventKind } from '@/prisma-generated-pn-types'

/**
 * The numbers the rules of dots at events go by, each said here alone. A rule is changed by changing
 * its number: what is suggested, what is refused and what a user is told follow. How long a dot lasts is
 * the same for every dot, also one given elsewhere, and is `dotBaseDurationDays` in `services/dots/constants.ts`.
 */
export const eventDotRules: EventDotRules = {
    suggested: {
        ORDINARY: { LATE_DEREGISTRATION: 3 },
        COMPANY_PRESENTATION: { LATE_DEREGISTRATION: 3 },
        SPEED_INTERVIEW: { LATE_DEREGISTRATION: 3 },
    },
    lateDeregistration: {
        freeHoursAfterRegistrationCloses: 0,
        freeUntilHoursBeforeEvent: 24,
        freeHoursAfterPlaceFromWaitingList: 24,
    },
    mostAtOnce: 4,
    atRegistration: [
        { activeDots: 2, punishment: { type: 'timeout', punishmentMinutes: 10 } },
        { activeDots: 3, punishment: { type: 'timeout', punishmentMinutes: 3 * 60 } },
        { activeDots: 4, punishment: { type: 'timeout', punishmentMinutes: 24 * 60 } },
        { activeDots: 5, punishment: { type: 'ban' } },
    ],
}

type EventDotRules = {
    /**
     * The dots suggested to whoever gives them, by the kind of the event and what they are for. The giver may
     * choose another number, up to `mostAtOnce`. A late deregistration may be 0, for none.
     */
    suggested: Record<EventKind, { LATE_DEREGISTRATION: number }>,
    /** When asking to be deregistered is free. It is late, and costs what is suggested, once none of these holds. */
    lateDeregistration: {
        /** Free until registration has closed, and this many hours after. */
        freeHoursAfterRegistrationCloses: number,
        /** Free while there are more than this many hours left to the event. */
        freeUntilHoursBeforeEvent: number,
        /** Free this many hours after a place is given to one who waited. */
        freeHoursAfterPlaceFromWaitingList: number,
    },
    /**
     * The most dots each may be given at once for not showing up or for a deregistration. The first are
     * given by the dozen, so this keeps a slip of the hand from banning a whole event.
     */
    mostAtOnce: number,
    /**
     * What active dots cost a user who registers: from `activeDots` and up, until the next step. A `timeout`
     * opens the registration that many minutes later for them, and a `ban` keeps them from registering.
     */
    atRegistration: { activeDots: number, punishment: DotPunishment }[],
}
