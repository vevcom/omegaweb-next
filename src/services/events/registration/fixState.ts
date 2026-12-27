import '@ow-server-only'
import { eventRegistrationQueueOrder, registrationsOfVariant, underEventLock } from './queue'
import { notifyPromotedFromWaitingList } from './notifyPromotedFromWaitingList'
import { holdingSeatOn, requiredLinkedEventIdOf, requiredLinkedEventSelection } from './linkedEventSeat'
import { eventSeatingOperations } from '@/services/events/seating/operations'
import { checkVisibility } from '@/auth/visibility/checkVisibility'
import { Smorekopp } from '@/services/error'
import logger from '@/lib/logger'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import { eventQuotaOrder } from '@/services/events/constants'
import { membershipFilterSelection } from '@/services/groups/constants'
import { toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Slot } from '@/services/events/slots/types'

export type PromotedRegistration = {
    id: number,
    userId: number | null,
    contact: { email: string | null } | null,
    slot: Slot | null,
}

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
 * Puts the registrations of a variant where they belong. A quota with more members than places
 * gives up its last ones, who queue again, though never one who has paid for the place: fewer
 * places than paid members is refused. Then each quota, in fill order, fills its free places
 * from the quotas after it, nearest first, and then from the waiting list, taking the first in
 * queue order who passes it. Someone taken off the waiting list loses their places on the waiting
 * lists of the other variants, unless the event allows registering for several. When the event
 * requires a seat on a linked event, only one holding it is taken off the waiting list, so one
 * who has lost it since they queued waits on.
 *
 * On a slotted variant everyone with a place holds a slot of their own, and no one waiting holds
 * one: whoever goes back to the waiting list gives their slot up, and whoever is seated without
 * one is given a free slot, see `slotsForSeated`. The places of a slotted variant are as many as
 * its slots, and no one is taken off its waiting list without a free slot also where a server of the
 * release before slots has saved it more places.
 *
 * Run it after whatever changed the places or the registrations, in `changePlaces`, or under `lockEvent`
 * by one who then tells the ones taken off the waiting list with `notifyPromoted`.
 */
export async function fixVariantPlaces(
    tx: Prisma.TransactionClient,
    variantId: number,
    change: PlaceChange = {},
): Promise<PromotedRegistration[]> {
    const variant = await tx.eventVariant.findUniqueOrThrow({
        where: { id: variantId },
        select: {
            eventId: true,
            registrationType: true,
            slots: { orderBy: { start: 'asc' }, select: { id: true, start: true, end: true } },
            event: { select: { allowRegistrationInMultipleVariants: true, ...requiredLinkedEventSelection } },
            quotas: {
                orderBy: eventQuotaOrder,
                select: { id: true, places: true, visibility: { include: visibilityIncluder } },
            },
        },
    })
    const registrations = await tx.eventRegistration.findMany({
        where: registrationsOfVariant(variantId),
        orderBy: eventRegistrationQueueOrder,
        select: {
            id: true,
            userId: true,
            quotaId: true,
            state: true,
            slotId: true,
            queuedAt: true,
            manuallyPaid: true,
            ledgerTransactions: { where: validTransactionFilter, select: { id: true }, take: 1 },
            contact: { select: { email: true } },
            user: { select: { memberships: { select: membershipFilterSelection } } },
        },
    })
    type Registration = typeof registrations[number]

    const quotas = variant.quotas.map(quota => ({
        id: quota.id,
        places: quota.places,
        visibility: toMatrix(quota.visibility),
        members: registrations.filter(registration => registration.quotaId === quota.id),
    }))
    const waiting = registrations.filter(registration => registration.state === 'WAITING_LIST')
    const linkedEventId = requiredLinkedEventIdOf(variant.event)
    const seatHolders = linkedEventId === null ? null : await holdingSeatOn(
        tx,
        linkedEventId,
        waiting.flatMap(registration => (registration.userId === null ? [] : [registration.userId])),
    )
    // One with a place keeps it, and a guest, who can hold no seat, is not held to it. A seat got
    // back on the linked event while waiting counts from the next change here, since a change to
    // the linked event fixes no places of its linking event.
    const maySeat = (registration: Registration) => seatHolders === null || registration.state === 'IN_QUOTA'
        || registration.userId === null || seatHolders.has(registration.userId)
    const hasPaid = (registration: Registration) =>
        registration.manuallyPaid || registration.ledgerTransactions.length > 0
    const evicted = quotas.flatMap(quota => {
        const over = quota.members.length - quota.places
        if (over <= 0) return []
        const leaving = quota.members.filter(member => !hasPaid(member)).slice(-over)
        if (leaving.length < over) {
            throw new Smorekopp(
                'BAD PARAMETERS',
                'Flere har betalt for plassen sin i kvoten enn plassene den får. Flytt eller meld av noen av dem først.'
            )
        }
        quota.members = quota.members.filter(member => !leaving.includes(member))
        return leaving
    })
    waiting.push(...evicted)
    waiting.sort((first, second) => first.queuedAt.getTime() - second.queuedAt.getTime() || first.id - second.id)

    const now = new Date()
    const moves: { registration: Registration, quotaId: number }[] = []
    const promoted: Registration[] = []
    let freeSlots = variant.registrationType === 'SLOTTED'
        ? variant.slots.length - quotas.reduce((sum, quota) => sum + quota.members.length, 0)
        : Infinity

    // Sequential by nature: a quota is filled from what the quotas before it left.
    quotas.forEach((quota, index) => {
        const passes = (registration: Registration) => maySeat(registration)
            && checkVisibility(registration.user?.memberships ?? [], quota.visibility)
        while (quota.members.length < quota.places) {
            const pools = [...quotas.slice(index + 1).map(lower => lower.members), ...(freeSlots > 0 ? [waiting] : [])]
            const pool = pools.find(candidates => candidates.some(passes))
            const candidate = pool?.find(passes)
            if (!pool || !candidate) break

            if (pool === waiting) freeSlots -= 1
            pool.splice(pool.indexOf(candidate), 1)
            quota.members.push(candidate)
            moves.push({ registration: candidate, quotaId: quota.id })
            if (candidate.state === 'WAITING_LIST') promoted.push(candidate)
            candidate.state = 'IN_QUOTA'
            candidate.quotaId = quota.id
        }
    })

    const requeued = evicted.filter(registration => waiting.includes(registration))
    for (const registration of requeued) await sendToWaitingList(tx, variantId, registration.id)

    const joiningId = change.joining?.id
    await Promise.all(moves.map(({ registration, quotaId }) => tx.eventRegistration.update({
        where: { id: registration.id },
        data: {
            state: 'IN_QUOTA',
            quotaId,
            waitingListVariantId: null,
            promotedAt: promoted.includes(registration) && registration.id !== joiningId ? now : undefined,
        },
    })))

    const slotsGiven = slotsForSeated(variant.slots, quotas.flatMap(quota => quota.members), {
        joining: change.joining,
        freedSlotIds: [change.freedSlotId ?? null, ...requeued.map(registration => registration.slotId)],
    })
    await Promise.all(Array.from(slotsGiven).map(([registrationId, slot]) => tx.eventRegistration.update({
        where: { id: registrationId },
        data: { slotId: slot.id },
    })))

    await leaveOtherWaitingLists(tx, { id: variantId, ...variant }, promoted.map(registration => registration.userId))

    const slotOf = (registrationId: number) => {
        const slot = slotsGiven.get(registrationId)
        return slot ? { start: slot.start, end: slot.end } : null
    }
    return promoted.flatMap(({ id, userId, contact }) => (
        id === joiningId ? [] : [{ id, userId, contact, slot: slotOf(id) }]
    ))
}

/**
 * The slots of those seated who hold none yet: the joining one the slot it picked, and each of the
 * others a free one, the slots freed by the change first and then the earliest, as long as there are
 * any. A list variant has no slots, so none is given.
 */
function slotsForSeated<SlotRow extends { id: number }>(
    slots: SlotRow[],
    seated: { id: number, slotId: number | null }[],
    { joining, freedSlotIds }: { joining?: PlaceChange['joining'], freedSlotIds: (number | null)[] },
): Map<number, SlotRow> {
    const given = new Map<number, SlotRow>()
    const unslotted = seated.filter(registration => registration.slotId === null)
    const picked = slots.find(slot => slot.id === joining?.slotId)
    if (joining && picked && unslotted.some(registration => registration.id === joining.id)) given.set(joining.id, picked)

    const held = seated.map(registration => given.get(registration.id)?.id ?? registration.slotId)
    const free = [
        ...slots.filter(slot => freedSlotIds.includes(slot.id)),
        ...slots.filter(slot => !freedSlotIds.includes(slot.id)),
    ].filter(slot => !held.includes(slot.id))

    for (const registration of unslotted) {
        if (registration.id === joining?.id) continue
        const slot = free.shift()
        if (!slot) break
        given.set(registration.id, slot)
    }
    return given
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
    variant: { id: number, eventId: number, event: { allowRegistrationInMultipleVariants: boolean } },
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
