import '@ow-server-only'
import { lockEvent, seatedInEvent } from './queue'
import { texts } from './texts'
import { Smorekopp } from '@/services/error'
import type { LanguageText } from '@/lib/languages'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

/** What `requiredLinkedEventIdOf` reads of an event. */
export const requiredLinkedEventSelection = {
    linkedEventId: true,
    requiresLinkedEventSeat: true,
} as const satisfies Prisma.EventSelect

type SeatRequirement = Prisma.EventGetPayload<{ select: typeof requiredLinkedEventSelection }>

/** The id of the event that registering for this one takes a seat on: the one it is linked to, when it requires that. */
export function requiredLinkedEventIdOf(event: SeatRequirement) {
    return event.requiresLinkedEventSeat ? event.linkedEventId : null
}

/**
 * Those of the users who hold a seat on the linked event. It takes the linked event's `lockEvent`,
 * which every change to its seats takes, so a seat is not given up or lost before the transaction
 * ends. The caller holds the lock of the linking event already, and the two are always taken in
 * that order: the linking event's first, then its linked event's. Nothing that holds a
 * linked event's lock takes or writes its linking event, which is why `destroy` lets go of the
 * link before it locks the linked event. This rests on `linksTo` never going in a circle.
 */
export async function holdingSeatOn(
    tx: Prisma.TransactionClient,
    linkedEventId: number,
    userIds: number[],
): Promise<Set<number>> {
    if (userIds.length === 0) return new Set()
    await lockEvent(tx, linkedEventId)
    return await seatHoldersAmong(tx, linkedEventId, userIds)
}

/**
 * Takes the lock of the linked event the event requires a seat on, if any. The caller holds the event's own already,
 * in the order of `holdingSeatOn`. Publishing takes it so that the linked event stays as ready as it is read until the
 * transaction ends. A removal of a paid registration takes it before the money goes back: a refund holds the account
 * paid into, which the linked event may share, and `fixVariantPlaces` would then wait for this lock while a removal
 * there holds it and waits for the account.
 */
export async function lockRequiredLinkedEvent(tx: Prisma.TransactionClient, eventId: number) {
    const linkedEventId = requiredLinkedEventIdOf(await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: requiredLinkedEventSelection,
    }))
    if (linkedEventId !== null) await lockEvent(tx, linkedEventId)
}

/**
 * Who registers, and the linked event they were found to see, `seenLinkedEventIdOf`, or null. The link may have
 * moved to another since, so the name is given only when the seat is required on that very one.
 */
type SeatAsked = { userId: number, seenLinkedEventId: number | null }

/**
 * Refuses a user who registers themselves without the seat the event requires on its linked event.
 * Run it under the event's `lockEvent`, so the seat stays as it is read.
 */
export async function assertHoldsRequiredSeat(tx: Prisma.TransactionClient, event: SeatRequirement, asked: SeatAsked) {
    const linkedEventId = requiredLinkedEventIdOf(event)
    if (linkedEventId === null) return
    const holders = await holdingSeatOn(tx, linkedEventId, [asked.userId])
    if (!holders.has(asked.userId)) {
        const refusal = await refusalNaming(tx, linkedEventId, asked.seenLinkedEventId)
        throw new Smorekopp('BAD PARAMETERS', refusal ?? texts.mayNotRegister)
    }
}

/** What `assertHoldsRequiredSeat` would refuse the user with as the seats are now, or null. */
export async function seatRefusalOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    { userId, seenLinkedEventId }: SeatAsked,
): Promise<LanguageText | null> {
    const linkedEventId = requiredLinkedEventIdOf(await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: requiredLinkedEventSelection,
    }))
    if (linkedEventId === null) return null
    const holders = await seatHoldersAmong(prisma, linkedEventId, [userId])
    return holders.has(userId) ? null : await refusalNaming(prisma, linkedEventId, seenLinkedEventId)
}

/** The event this one is linked to, or null when it is not among the events seen, an authorizer's filter. */
export async function seenLinkedEventIdOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    eventsSeen: Prisma.EventWhereInput = {},
) {
    const seen = await prisma.event.findFirst({
        where: { AND: [{ linkedFrom: { id: eventId } }, eventsSeen] },
        select: { id: true },
    })
    return seen?.id ?? null
}

async function seatHoldersAmong(
    prisma: PrismaPossibleTransaction<false>,
    linkedEventId: number,
    userIds: number[],
): Promise<Set<number>> {
    const seats = await prisma.eventRegistration.findMany({
        where: { userId: { in: userIds }, ...seatedInEvent(linkedEventId) },
        select: { userId: true },
    })
    return new Set(seats.flatMap(seat => (seat.userId === null ? [] : [seat.userId])))
}

/**
 * Why a user without a seat on the linked event may not register, which names it only when it is the one that was
 * seen. Null when that one is deleted since the requirement was read, which is then not in force.
 */
async function refusalNaming(
    prisma: PrismaPossibleTransaction<false>,
    linkedEventId: number,
    seenLinkedEventId: number | null,
): Promise<LanguageText | null> {
    if (linkedEventId !== seenLinkedEventId) return texts.mayNotRegister
    const linkedEvent = await prisma.event.findUnique({ where: { id: linkedEventId }, select: { name: true } })
    return linkedEvent && texts.seatRequired(linkedEvent.name)
}
