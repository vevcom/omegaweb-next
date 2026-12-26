import type { DotPunishment } from './registration/types'
import type { DotEventReason, EventKind } from '@/prisma-generated-pn-types'

/**
 * The numbers the rules of dots at events go by, each said here alone. A rule is changed by changing
 * its number: what is suggested, what is refused and what a user is told follow. How long a dot lasts is
 * the same for every dot, also one given elsewhere, and is `dotBaseDurationDays` in `services/dots/constants.ts`.
 */
export const eventDotRules: EventDotRules = {
    suggested: {
        ORDINARY: { NO_SHOW: 4, LATE_DEREGISTRATION: 3, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
        COMPANY_PRESENTATION: { NO_SHOW: 4, LATE_DEREGISTRATION: 3, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
        SPEED_INTERVIEW: { NO_SHOW: 4, LATE_DEREGISTRATION: 3, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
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
     * choose another number. Those for not showing up and a late deregistration are at most `mostAtOnce`, and only
     * that for a late deregistration may be 0, for none.
     */
    suggested: Record<EventKind, Record<DotEventReason, number>>,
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
     * The most dots each may be given when all who did not show up are given them at once, so that a slip of the
     * hand does not ban a whole event, and for a deregistration. It does not hold where one user is given a dot by hand.
     */
    mostAtOnce: number,
    /**
     * What active dots cost a user who registers: from `activeDots` and up, until the next step. A `timeout`
     * opens the registration that many minutes later for them, and a `ban` keeps them from registering.
     */
    atRegistration: { activeDots: number, punishment: DotPunishment }[],
}
