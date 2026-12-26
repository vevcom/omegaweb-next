import type { DotEventReason } from '@/prisma-generated-pn-types'

/** What a dot given for an event is for, in the words its user reads. A deregistration is not always late. */
export const dotEventReasons = {
    NO_SHOW: 'Møtte ikke opp',
    LATE_DEREGISTRATION: 'Avmelding',
    LATE_ARRIVAL: 'Kom for sent',
    BEHAVIOUR: 'Oppførsel',
} as const satisfies Record<DotEventReason, string>

/** A number of dots in words, as they stand inside a sentence. */
export function displayDots(value: number) {
    if (value === 0) return 'ingen prikker'
    return `${value} ${value === 1 ? 'prikk' : 'prikker'}`
}
