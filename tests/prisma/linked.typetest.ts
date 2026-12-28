import { linked } from '@/prisma/linked'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Row = { id: number }

export function requiredRelations(
    dot: { user: Row | null, accuser: Row | null, dots: Row | null },
    trial: { registeredBy: Row | null },
): Row[] {
    const { user, accuser } = linked('Dot', dot, 'user', 'accuser')
    // @ts-expect-error The accuser was not named, so it may still be missing.
    const unnamed: Row = linked('Dot', dot, 'user').accuser
    // @ts-expect-error The one who registered a trial may have been deleted.
    linked('AdmissionTrial', trial, 'registeredBy')
    // @ts-expect-error The dots have no such relation.
    linked('Dot', dot, 'dots')
    return [user, accuser, unnamed]
}
