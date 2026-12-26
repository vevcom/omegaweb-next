import '@ow-server-only'
import { presentationSeatRefusal } from './constants'
import { lockEvent, seatedInEvent } from './queue'
import { Smorekopp } from '@/services/error'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

/** What `requiredPresentationIdOf` reads of an event. */
export const requiredPresentationSelection = {
    companyPresentationId: true,
    requiresPresentationSeat: true,
} as const satisfies Prisma.EventSelect

type SeatRequirement = Prisma.EventGetPayload<{ select: typeof requiredPresentationSelection }>

/** The presentation registering for the event takes a seat on: the one it is linked to, when it says so. */
export function requiredPresentationIdOf(event: SeatRequirement) {
    return event.requiresPresentationSeat ? event.companyPresentationId : null
}

/**
 * Those of the users who hold a seat on the presentation. It takes the presentation's `lockEvent`,
 * which every change to its seats takes, so a seat is not given up or lost before the transaction
 * ends. The caller holds the lock of the speed interview already, and the two are always taken in
 * that order: the speed interview's first, then its presentation's. Nothing that holds a
 * presentation's lock takes or writes its speed interview, which is why `destroy` lets go of the
 * link before it locks the presentation.
 */
export async function holdingSeatOn(
    tx: Prisma.TransactionClient,
    presentationId: number,
    userIds: number[],
): Promise<Set<number>> {
    if (userIds.length === 0) return new Set()
    await lockEvent(tx, presentationId)
    return await seatHoldersAmong(tx, presentationId, userIds)
}

/**
 * Who registers, and the presentation they were found to see, `seenPresentationIdOf`, or null. The link may have
 * moved to another since, so the name is given only when the seat is required on that very one.
 */
type SeatAsked = { userId: number, seenPresentationId: number | null }

/**
 * Refuses a user who registers themselves without the seat on the presentation the event requires.
 * Run it under the event's `lockEvent`, so the seat stays as it is read.
 */
export async function assertHoldsRequiredSeat(tx: Prisma.TransactionClient, event: SeatRequirement, asked: SeatAsked) {
    const presentationId = requiredPresentationIdOf(event)
    if (presentationId === null) return
    const holders = await holdingSeatOn(tx, presentationId, [asked.userId])
    if (!holders.has(asked.userId)) {
        const refusal = await refusalNaming(tx, presentationId, asked.seenPresentationId)
        throw new Smorekopp('BAD PARAMETERS', refusal ?? presentationSeatRefusal(null))
    }
}

/** What `assertHoldsRequiredSeat` would refuse the user with as the seats are now, or null. */
export async function seatRefusalOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    { userId, seenPresentationId }: SeatAsked,
): Promise<string | null> {
    const presentationId = requiredPresentationIdOf(await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: requiredPresentationSelection,
    }))
    if (presentationId === null) return null
    const holders = await seatHoldersAmong(prisma, presentationId, [userId])
    return holders.has(userId) ? null : await refusalNaming(prisma, presentationId, seenPresentationId)
}

/** The presentation the event is linked to, or null when it is not among the events seen, an authorizer's filter. */
export async function seenPresentationIdOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    eventsSeen: Prisma.EventWhereInput = {},
) {
    const seen = await prisma.event.findFirst({
        where: { AND: [{ speedInterview: { id: eventId } }, eventsSeen] },
        select: { id: true },
    })
    return seen?.id ?? null
}

async function seatHoldersAmong(
    prisma: PrismaPossibleTransaction<false>,
    presentationId: number,
    userIds: number[],
): Promise<Set<number>> {
    const seats = await prisma.eventRegistration.findMany({
        where: { userId: { in: userIds }, ...seatedInEvent(presentationId) },
        select: { userId: true },
    })
    return new Set(seats.flatMap(seat => (seat.userId === null ? [] : [seat.userId])))
}

/**
 * `presentationSeatRefusal` of the presentation, which names it only when it is the one that was seen. Null when
 * that one is deleted since the requirement was read, which is then not in force.
 */
async function refusalNaming(
    prisma: PrismaPossibleTransaction<false>,
    presentationId: number,
    seenPresentationId: number | null,
) {
    if (presentationId !== seenPresentationId) return presentationSeatRefusal(null)
    const presentation = await prisma.event.findUnique({ where: { id: presentationId }, select: { name: true } })
    return presentation && presentationSeatRefusal(presentation)
}
