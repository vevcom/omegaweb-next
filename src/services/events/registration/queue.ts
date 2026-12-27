import '@ow-server-only'
import { REGISTRATION_READER_TYPE, registrationQueueTransaction } from './constants'
import { takeAdvisoryLockOnId } from '@/lib/advisoryLocks'
import { orderByOf, sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Page } from '@/lib/paging/types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { EventRegistrationPageCursor, EventRegistrationPageDetails } from './types'

export type QueueSpot = { id: number, queuedAt: Date }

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

export function registrationsOfEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }] }
}

export function registrationsOfVariant(variantId: number): Prisma.EventRegistrationWhereInput {
    return { OR: [{ quota: { variantId } }, { waitingListVariantId: variantId }] }
}

export function seatedInEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'IN_QUOTA', quota: { variant: { eventId } } }
}

export function waitingInEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'WAITING_LIST', waitingListVariant: { eventId } }
}

export function waitingInVariant(variantId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'WAITING_LIST', waitingListVariantId: variantId }
}

export function queuedAhead(spot: QueueSpot): Prisma.EventRegistrationWhereInput {
    return {
        OR: [
            { queuedAt: { lt: spot.queuedAt } },
            { queuedAt: spot.queuedAt, id: { lt: spot.id } },
        ],
    }
}

export function queuedBehind(spot: QueueSpot): Prisma.EventRegistrationWhereInput {
    return {
        OR: [
            { queuedAt: { gt: spot.queuedAt } },
            { queuedAt: spot.queuedAt, id: { gt: spot.id } },
        ],
    }
}

/**
 * Spreads the registrations on the waiting list of a variant that share a queue time a millisecond
 * apart, keeping their order. Run it under `lockEvent`.
 */
export async function untieQueue(tx: Prisma.TransactionClient, variantId: number): Promise<Map<number, Date>> {
    const registrations = await tx.eventRegistration.findMany({
        where: waitingInVariant(variantId),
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
    return sortedPageSelection(page, queueSegmentOrder(details.type), queueSegmentFilter(details))
}

/** A segment of the queue, optionally of one variant, and narrowed to those matching every word of a search. */
function queueSegmentFilter({
    eventId,
    type,
    variantId,
    search,
}: EventRegistrationPageDetails): Prisma.EventRegistrationWhereInput {
    const waiting = type === REGISTRATION_READER_TYPE.WAITING_LIST
    const words = search?.split(/\s+/).filter(Boolean) ?? []
    const contains = (word: string) => ({ contains: word, mode: 'insensitive' as const })

    return {
        AND: [
            waiting ? waitingInEvent(eventId) : seatedInEvent(eventId),
            ...(variantId === undefined ? [] : [
                waiting ? { waitingListVariantId: variantId } : { quota: { variantId } },
            ]),
            ...words.map(word => ({
                OR: [
                    { user: { firstname: contains(word) } },
                    { user: { lastname: contains(word) } },
                    { user: { username: contains(word) } },
                    { contact: { name: contains(word) } },
                ],
            })),
        ],
    }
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
