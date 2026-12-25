import { osloDateTime } from '@/lib/dates/oslo'
import type { JobAd, Prisma } from '@/prisma-generated-pn-types'

type Deadline = Pick<JobAd, 'deadlineKind' | 'applicationDeadline' | 'archived'>

/**
 * The active job ads. The last day of an ad is a day with no time: the one its stored instant falls on in
 * Norwegian time, and the ad is active through the whole of it. `isActive` is the same on a read job ad, so
 * the two must change together.
 */
export function activeJobAdWhere(now: Date) {
    const today = startOfDayInOslo(now)
    return {
        archived: false,
        OR: [
            // The database answers neither yes nor no of a comparison with null, and `NOT` keeps that, so null is refused.
            { deadlineKind: 'DATE', applicationDeadline: { not: null, gte: today } },
            { deadlineKind: { not: 'DATE' }, lastActiveDay: null },
            { deadlineKind: { not: 'DATE' }, lastActiveDay: { not: null, gte: today } },
        ],
    } as const satisfies Prisma.JobAdWhereInput
}

export function inactiveJobAdWhere(now: Date) {
    return { NOT: activeJobAdWhere(now) } as const satisfies Prisma.JobAdWhereInput
}

/** The job ad as those who may read it see it: whether it is active, and never its last active day. */
export function withActive<Row extends Deadline & Pick<JobAd, 'lastActiveDay'>>(row: Row, now: Date) {
    const { lastActiveDay, ...jobAd } = row
    return { ...jobAd, active: isActive(row, lastActiveDay, now) }
}

function isActive({ archived, deadlineKind, applicationDeadline }: Deadline, lastActiveDay: Date | null, now: Date) {
    if (archived) return false
    const lastDay = deadlineKind === 'DATE' ? applicationDeadline : lastActiveDay
    if (!lastDay) return deadlineKind !== 'DATE'
    return lastDay >= startOfDayInOslo(now)
}

function startOfDayInOslo(date: Date) {
    return osloDateTime(date).startOf('day').toJSDate()
}
