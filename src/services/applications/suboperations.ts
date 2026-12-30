import '@ow-server-only'
import { applyReordering } from '@/lib/reordering'
import { takeAdvisoryLockOnIds } from '@/lib/advisoryLocks'
import type { Prisma } from '@/prisma-generated-pn-types'

/** Keeps the period, and which committees take part in it, as they are: whatever changes either takes this first. */
export async function lockPeriod(tx: Prisma.TransactionClient, periodId: number) {
    await tx.$queryRaw`SELECT id FROM "ApplicationPeriod" WHERE id = ${periodId} FOR UPDATE`

    const readParticipations = () => tx.committeeParticipationInApplicationPeriod.findMany({
        where: { applicationPeriodId: periodId },
        select: { id: true, committeeId: true, paragraphId: true, videoLinkId: true },
    })
    return {
        id: periodId,
        readParticipations,
        readPriorityDeadline: async () => {
            const { endPriorityDate } = await tx.applicationPeriod.findUniqueOrThrow({
                where: { id: periodId },
                select: { endPriorityDate: true },
            })
            return endPriorityDate
        },
        closeToApplicantsOf: (participationIds: number[]) => closeToApplicants(tx, { periodId, participationIds }),
        closeToAllApplicants: async () => {
            const participations = await readParticipations()
            await closeToApplicants(tx, { periodId, participationIds: participations.map(({ id }) => id) })
            return participations
        },
    }
}

export type LockedPeriod = Awaited<ReturnType<typeof lockPeriod>>

/**
 * Keeps the committees in their period, or waits for one that is leaving. It is the lock Postgres takes for the foreign
 * key of an application that is made, or is changed twice as an order does. The deletion of the period and the removal of
 * all texts in it wait for it too, so a request that changes several applications in a period keeps one of its committees.
 */
export async function keepParticipations(tx: Prisma.TransactionClient, participationIds: number[]) {
    await tx.$queryRaw`
        SELECT id FROM "CommitteeParticipationInApplicationPeriod"
        WHERE id = ANY(${participationIds}) ORDER BY id FOR KEY SHARE
    `
    return { lockPriorities: (userId: number) => lockPrioritiesOfApplicant(tx, userId) }
}

/** Waits for what applicants are doing with the participations, and holds the next of it back. */
async function closeToApplicants(
    tx: Prisma.TransactionClient,
    { periodId, participationIds }: { periodId: number, participationIds: number[] },
) {
    await tx.$queryRaw`
        SELECT id FROM "CommitteeParticipationInApplicationPeriod" WHERE id = ANY(${participationIds}) ORDER BY id FOR UPDATE
    `
    return {
        lockPrioritiesOfApplicants: async () => {
            const applicants = await tx.application.findMany({
                where: { applicationPeriodId: periodId, applicationPeriodCommitteeId: { in: participationIds } },
                select: { userId: true },
                distinct: ['userId'],
            })
            return await lockPriorities(tx, applicants.map(({ userId }) => userId))
        },
    }
}

async function lockPrioritiesOfApplicant(tx: Prisma.TransactionClient, userId: number) {
    return {
        ...await lockPriorities(tx, [userId]),
        readLast: async (periodId: number) => {
            const last = await tx.application.findFirst({
                where: { userId, applicationPeriodId: periodId },
                orderBy: { priority: 'desc' },
                select: { priority: true },
            })
            return last?.priority ?? 0
        },
        reorder: (periodId: number, participationIds: number[]) => reorder(tx, { userId, periodId, participationIds }),
    }
}

async function lockPriorities(tx: Prisma.TransactionClient, userIds: number[]) {
    await takeAdvisoryLockOnIds(tx, 'applicationsOfUser', userIds)
    return { closeRanks: (periodId: number) => closeRanks(tx, { periodId, userIds }) }
}

/** Has the applications of each user in the period run 1..n again, after some of them are deleted. */
async function closeRanks(
    tx: Prisma.TransactionClient,
    { periodId, userIds }: { periodId: number, userIds: number[] },
) {
    const applications = await tx.application.findMany({
        where: { applicationPeriodId: periodId, userId: { in: userIds } },
        orderBy: [{ userId: 'asc' }, { priority: 'asc' }],
        select: { id: true, userId: true, priority: true },
    })

    const nextPriority = new Map<number, number>()
    const moves = applications.flatMap(application => {
        const priority = (nextPriority.get(application.userId) ?? 0) + 1
        nextPriority.set(application.userId, priority)
        return application.priority === priority ? [] : [{ id: application.id, priority }]
    })

    // One at a time: (userId, applicationPeriodId, priority) is unique, and every move goes down
    // into the slot the move before it just left free.
    await moves.reduce(async (previous, move) => {
        await previous
        await tx.application.update({ where: { id: move.id }, data: { priority: move.priority } })
    }, Promise.resolve())
}

async function reorder(
    tx: Prisma.TransactionClient,
    { userId, periodId, participationIds }: { userId: number, periodId: number, participationIds: number[] },
) {
    const applications = await tx.application.findMany({
        where: { userId, applicationPeriodId: periodId },
        select: { applicationPeriodCommitteeId: true },
    })
    const setPriority = (applicationPeriodCommitteeId: number, priority: number) => tx.application.update({
        where: { userId_applicationPeriodCommitteeId: { userId, applicationPeriodCommitteeId } },
        data: { priority },
    })
    // By way of the negatives: (userId, applicationPeriodId, priority) is unique, so no application
    // can take a priority while another still holds it.
    await applyReordering(
        participationIds,
        applications.map(application => application.applicationPeriodCommitteeId),
        (participationId, position) => setPriority(participationId, -(position + 1)),
    )
    await Promise.all(participationIds.map(
        (participationId, position) => setPriority(participationId, position + 1)
    ))
}
