import type { DotPunishment } from './registration/types'

/**
 * The numbers the rules of dots at events go by, each said here alone. A rule is changed by changing
 * its number: what is refused and what a user is told follow. How long a dot lasts is the same for
 * every dot, also one given elsewhere, and is `dotBaseDurationDays` in `services/dots/constants.ts`.
 */
export const eventDotRules: EventDotRules = {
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
     * The most dots each may be given at once for not showing up. They are given by the dozen, so this keeps
     * a slip of the hand from banning a whole event.
     */
    mostAtOnce: number,
    /**
     * What active dots cost a user who registers: from `activeDots` and up, until the next step. A `timeout`
     * opens the registration that many minutes later for them, and a `ban` keeps them from registering.
     */
    atRegistration: { activeDots: number, punishment: DotPunishment }[],
}
