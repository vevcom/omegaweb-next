import '@ow-server-only'
import { REGISTRATION_READER_TYPE, registrationQueueTransaction } from './constants'
import { eventRegistrationLib } from './lib'
import { takeAdvisoryLockOnId } from '@/lib/advisoryLocks'
import { orderByOf, sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Page } from '@/lib/paging/types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { EventRegistrationPageCursor, EventRegistrationPageDetails } from './types'

type RegistrationSortKeys = SortKeys<
    EventRegistrationPageCursor,
    Prisma.EventRegistrationWhereInput,
    Prisma.EventRegistrationOrderByWithRelationInput
>

const queueSortKeys: RegistrationSortKeys = [
    { cursor: 'queuedAt', column: <At>(queuedAt: At) => ({ queuedAt }) },
    { cursor: 'id', column: <At>(id: At) => ({ id }) },
]

/** Queue order within a quota and on a waiting list. Ties on `queuedAt` fall back to the id. */
export const eventRegistrationQueueOrder = orderByOf(queueSortKeys)

/**
 * Locks the registrations of an event for the rest of the transaction. Everything that changes who
 * holds a place takes this lock first, so the places it reads are the places it changes.
 */
export async function lockEvent(tx: Prisma.TransactionClient, eventId: number) {
    await takeAdvisoryLockOnId(tx, 'eventRegistrations', eventId)
}

/**
 * Locks the row of every registration to the event for the rest of the transaction, those waiting too. A payment
 * takes the row's lock and not the event's, so none can start for any of them. Run it under `lockEvent`.
 */
export async function lockRegistrationsOfEvent(tx: Prisma.TransactionClient, eventId: number) {
    await tx.$queryRaw`
        SELECT r."id" FROM "EventRegistration" r
        LEFT JOIN "EventQuota" q ON q."id" = r."quotaId"
        JOIN "EventVariant" v ON v."id" = COALESCE(q."variantId", r."waitingListVariantId")
        WHERE v."eventId" = ${eventId}
        ORDER BY r."id"
        FOR UPDATE OF r
    `
}

/** Runs a change in a transaction that holds the lock of the event from its first query, and waits its turn for it. */
export async function underEventLock<Changed>(
    prisma: PrismaPossibleTransaction<true>,
    eventId: number,
    change: (tx: Prisma.TransactionClient) => Promise<Changed>,
): Promise<Changed> {
    return await prisma.$transaction(async tx => {
        await lockEvent(tx, eventId)
        return await change(tx)
    }, registrationQueueTransaction)
}

/**
 * Spreads the registrations on the waiting list of a variant that share a queue time a millisecond
 * apart, keeping their order. Run it under `lockEvent`.
 */
export async function untieQueue(tx: Prisma.TransactionClient, variantId: number): Promise<Map<number, Date>> {
    const registrations = await tx.eventRegistration.findMany({
        where: eventRegistrationLib.waitingInVariant(variantId),
        orderBy: eventRegistrationQueueOrder,
        select: { id: true, queuedAt: true },
    })

    const times = new Map<number, Date>()
    let previous: Date | null = null
    for (const registration of registrations) {
        let queuedAt = registration.queuedAt
        if (previous && queuedAt.getTime() <= previous.getTime()) {
            queuedAt = new Date(previous.getTime() + 1)
            await tx.eventRegistration.update({ where: { id: registration.id }, data: { queuedAt } })
        }
        times.set(registration.id, queuedAt)
        previous = queuedAt
    }
    return times
}

/** The selection of a page of a segment of the queue. */
export function queueSegmentPage({ page, details }: {
    page: Page<number, EventRegistrationPageCursor>,
    details: EventRegistrationPageDetails,
}) {
    return sortedPageSelection(page, queueSegmentOrder(details.type), eventRegistrationLib.queueSegmentFilter(details))
}

/** Those with a place list by variant, quota and queue; the waiting lists by variant and queue. */
export function queueSegmentOrder(type: REGISTRATION_READER_TYPE): RegistrationSortKeys {
    return type === REGISTRATION_READER_TYPE.WAITING_LIST ? [
        { cursor: 'variantOrder', column: <At>(order: At) => ({ waitingListVariant: { order } }) },
        ...queueSortKeys,
    ] : [
        { cursor: 'variantOrder', column: <At>(order: At) => ({ quota: { variant: { order } } }) },
        { cursor: 'quotaOrder', column: <At>(order: At) => ({ quota: { order } }) },
        ...queueSortKeys,
    ]
}
