import { defineErrors } from '@/lib/errors/defineErrors'
import { Smorekopp } from '@/lib/errors/error'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const errors = defineErrors('lockers', {
    hasLockers: {
        kind: 'UNPERMITTED CASCADE',
        text: ({ building, lockers }: { building: string, lockers: number }) => ({ nb: `${building}: ${lockers}` }),
    },
    isTaken: { kind: 'DUPLICATE', text: { nb: 'Tatt' } },
    isFull: { kind: 'BAD DATA', text: () => ({ nb: 'Fullt' }) },
    endsBefore: { kind: 'BAD DATA', text: ({ start }: { start: Date }) => ({ nb: start.toISOString() }) },
})

export function made() {
    const code: 'lockers.hasLockers' = errors.hasLockers({ building: 'A', lockers: 1 }).code
    const lockers: number = errors.hasLockers({ building: 'A', lockers: 1 }).data.lockers
    errors.isFull()
    // @ts-expect-error -- The data is missing.
    errors.hasLockers()
    // @ts-expect-error -- The data is incomplete.
    errors.hasLockers({ building: 'A' })
    // @ts-expect-error -- Its text is fixed, so it takes no data.
    errors.isTaken({ building: 'A' })
    // @ts-expect-error -- A Date does not cross as it is.
    errors.endsBefore({ start: new Date() })
    // @ts-expect-error -- An error and its code are not the same.
    throw new Smorekopp('lockers.isTaken', { code, lockers })
}

defineErrors('refused', {
    // @ts-expect-error -- A text is written by language, and is no string.
    text: { kind: 'BAD DATA', text: 'For kort' },
    // @ts-expect-error -- Nor does a function make a string.
    made: { kind: 'BAD DATA', text: ({ minimum }: { minimum: number }) => `Minst ${minimum}` },
    // @ts-expect-error -- There is no such kind.
    kind: { kind: 'TOO SHORT', text: { nb: 'For kort' } },
})
