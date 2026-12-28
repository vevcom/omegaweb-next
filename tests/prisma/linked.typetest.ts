import { linked } from '@/prisma/prisma8/linked'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Row = { id: number }

export function requiredRelations(row: Row | null): Row[] {
    return [
        linked('Dot', 'accuser', row),
        // @ts-expect-error A dot need not be of an event.
        linked('Dot', 'event', row),
        // @ts-expect-error The dots have no such relation.
        linked('Dot', 'dots', row),
    ]
}
