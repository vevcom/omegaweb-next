import '@ow-server-only'
import { eventRegistrationQueueOrder, underEventLock } from './queue'
import { eventRegistrationLib } from './lib'
import { planPlaces } from './placePlan'
import { isPaid, paidSelection } from './paymentStatus'
import { notifyPromotedFromWaitingList } from './notifyPromotedFromWaitingList'
import { holdingSeatOn, requiredLinkedEventIdOf, requiredLinkedEventSelection } from './linkedEventSeat'
import { eventSeatingOperations } from '@/services/events/seating/operations'
import logger from '@/lib/logger'
import { eventQuotaOrder } from '@/services/events/constants'
import { slotTimesSelection } from '@/services/events/slots/constants'
import { membershipFilterSelection } from '@/services/groups/constants'
import { toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import type { PlacePlan, VariantPlaces } from './placePlan'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Slot } from '@/services/events/slots/types'

export type PromotedRegistration = {
    id: number,
    userId: number | null,
    contact: { email: string | null } | null,
    slot: Slot | null,
}

type VariantOfEvent = { id: number, eventId: number, event: { allowRegistrationInMultipleVariants: boolean } }

/** What a change to the registrations of a variant tells the pass that puts them in place. */
export type PlaceChange = {
    /**
     * A registration only just made, so seating it is an ordinary sign-up and not a promotion. On
     * a slotted variant it holds the slot it picked once seated, or none, which its maker refuses.
     */
    joining?: { id: number, slotId: number | null },
    /** A slot the change gave up, which the first one seated gets before any other free slot. */
    freedSlotId?: number | null,
}

/**
 * Makes a change to who holds the places of an event under its lock, and tells those it took off the waiting
 * list once it is saved. The change calls `fixVariantPlaces` itself, since some have more to check or to do
 * once the places are fixed, and says whom to tell as `promoted`. Gives what the change gave.
 */
export async function changePlaces<Changed extends { promoted: PromotedRegistration[] }>(
    prisma: PrismaPossibleTransaction<true>,
    eventId: number,
    change: (tx: Prisma.TransactionClient) => Promise<Changed>,
): Promise<Changed> {
    const changed = await underEventLock(prisma, eventId, change)
    await notifyPromoted(prisma, eventId, changed.promoted)
    return changed
}

/**
 * Puts the registrations of a variant where they belong, as `planPlaces` decides, and gives the ones taken
 * off the waiting list, who are yet to be told.
 *
 * Run it after whatever changed the places or the registrations, in `changePlaces`, or under `lockEvent`
 * by one who then tells them with `notifyPromoted`.
 */
export async function fixVariantPlaces(
    tx: Prisma.TransactionClient,
    variantId: number,
    change: PlaceChange = {},
): Promise<PromotedRegistration[]> {
    const variant = await readVariantPlaces(tx, variantId)
    const plan = planPlaces(variant, change)
    await carryOut(tx, variant, plan)
    return plan.promoted
}

async function readVariantPlaces(
    tx: Prisma.TransactionClient,
    variantId: number,
): Promise<VariantPlaces & VariantOfEvent> {
    const variant = await tx.eventVariant.findUniqueOrThrow({
        where: { id: variantId },
        select: {
            eventId: true,
            registrationType: true,
            slots: { orderBy: { start: 'asc' }, select: { id: true, ...slotTimesSelection } },
            event: { select: { allowRegistrationInMultipleVariants: true, ...requiredLinkedEventSelection } },
            quotas: {
                orderBy: eventQuotaOrder,
                select: { id: true, places: true, visibility: { include: visibilityIncluder } },
            },
        },
    })
    const registrations = await tx.eventRegistration.findMany({
        where: eventRegistrationLib.ofVariant(variantId),
        orderBy: eventRegistrationQueueOrder,
        select: {
            id: true,
            userId: true,
            quotaId: true,
            state: true,
            slotId: true,
            queuedAt: true,
            ...paidSelection,
            contact: { select: { email: true } },
            user: { select: { memberships: { select: membershipFilterSelection } } },
        },
    })
    const linkedEventId = requiredLinkedEventIdOf(variant.event)
    const usersWaiting = registrations.flatMap(({ state, userId }) => (
        state === 'WAITING_LIST' && userId !== null ? [userId] : []
    ))
    return {
        ...variant,
        id: variantId,
        quotas: variant.quotas.map(quota => ({ ...quota, visibility: toMatrix(quota.visibility) })),
        registrationsInQueueOrder: registrations.map(registration => ({
            ...registration,
            paid: isPaid(registration),
            memberships: registration.user?.memberships ?? [],
        })),
        seatHolders: linkedEventId === null ? null : await holdingSeatOn(tx, linkedEventId, usersWaiting),
    }
}

/** Those sent to the waiting list go first, since the slots they give up may be among those given. */
async function carryOut(tx: Prisma.TransactionClient, variant: VariantOfEvent, plan: PlacePlan) {
    const now = new Date()
    for (const registrationId of plan.sentToWaitingList) await sendToWaitingList(tx, variant.id, registrationId)
    await Promise.all(plan.seated.map(({ registrationId, quotaId, promoted }) => tx.eventRegistration.update({
        where: { id: registrationId },
        data: { state: 'IN_QUOTA', quotaId, waitingListVariantId: null, promotedAt: promoted ? now : undefined },
    })))
    await Promise.all(plan.slotsGiven.map(({ registrationId, slotId }) => tx.eventRegistration.update({
        where: { id: registrationId },
        data: { slotId },
    })))
    await leaveOtherWaitingLists(tx, variant, plan.usersLetIn)
}

/**
 * Sends a registration with a place in the variant to its waiting list, without the seat, the slot and the time
 * to pay that went with the place. It keeps its turn in the queue unless given another.
 */
export async function sendToWaitingList(
    tx: Prisma.TransactionClient,
    variantId: number,
    registrationId: number,
    queuedAt?: Date,
) {
    await eventSeatingOperations.internal.handOver.internalCall({ prisma: tx, params: { registrationId } })
    await tx.eventRegistration.update({
        where: { id: registrationId, quota: { variantId } },
        data: {
            state: 'WAITING_LIST',
            quotaId: null,
            waitingListVariantId: variantId,
            queuedAt,
            promotedAt: null,
            slotId: null,
        },
    })
}

/**
 * Takes the users off the waiting lists of the event's other variants once they hold a place in
 * this one, unless the event allows registering for several. For whoever seats them: the
 * place-fixing pass, and administrators seating someone directly.
 */
export async function leaveOtherWaitingLists(
    tx: Prisma.TransactionClient,
    variant: VariantOfEvent,
    userIds: (number | null)[],
) {
    const seated = userIds.flatMap(userId => (userId === null ? [] : [userId]))
    if (seated.length === 0 || variant.event.allowRegistrationInMultipleVariants) return
    await tx.eventRegistration.deleteMany({
        where: {
            userId: { in: seated },
            waitingListVariant: { eventId: variant.eventId, id: { not: variant.id } },
        },
    })
}

/**
 * Tells the ones `fixVariantPlaces` took off the waiting list, once the change is saved. It logs what
 * fails and throws nothing, as `notifySlotChanges` does.
 */
export async function notifyPromoted(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    promoted: PromotedRegistration[],
) {
    if (promoted.length === 0) return
    const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, kind: true, name: true, infoNotificationChannelId: true },
    }).catch((error: unknown) => {
        logger.error(`Could not read event ${eventId} to tell of promotions`, { error })
        return null
    })
    if (!event) return
    await notifyPromotedFromWaitingList(event, promoted)
}
