import type { DotEventReason, Prisma } from '@/prisma-generated-pn-types'

const dotBaseDurationDays = 30

export const dotBaseDuration = 1000 * 60 * 60 * 24 * dotBaseDurationDays

export const dotsIncluder = {
    user: {
        select: {
            firstname: true,
            lastname: true,
            username: true
        }
    },
    accuser: {
        select: {
            firstname: true,
            lastname: true,
            username: true
        }
    }
} as const satisfies Prisma.DotInclude

/** What a dot given for an event is for, in the words its user reads. A deregistration is not always late. */
export const dotEventReasons = {
    NO_SHOW: 'Møtte ikke opp',
    LATE_DEREGISTRATION: 'Avmelding',
    LATE_ARRIVAL: 'Kom for sent',
    BEHAVIOUR: 'Oppførsel',
} as const satisfies Record<DotEventReason, string>
