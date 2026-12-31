import { eventRegistrationLib } from './lib'
import { checkVisibility } from '@/auth/visibility/checkVisibility'
import { Smorekopp } from '@/services/error'
import type { PlaceChange, PromotedRegistration } from './fixState'
import type { EventRegistrationState, EventRegistrationType } from '@/prisma-generated-pn-types'
import type { MembershipFiltered } from '@/services/groups/types'
import type { Slot } from '@/services/events/slots/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

/** A variant as it is under the lock of its event, with its quotas in the order they fill. */
export type VariantPlaces = {
    registrationType: EventRegistrationType,
    slots: (Slot & { id: number })[],
    quotas: Quota[],
    registrationsInQueueOrder: Registration[],
    /** The users waiting who hold the seat required on a linked event, or null when none is required. */
    seatHolders: Set<number> | null,
}

type Quota = { id: number, places: number, visibility: VisibilityMatrix }

type Registration = {
    id: number,
    userId: number | null,
    contact: { email: string | null } | null,
    memberships: MembershipFiltered[],
    state: EventRegistrationState,
    quotaId: number | null,
    slotId: number | null,
    paid: boolean,
}

/** What is to happen to the registrations of a variant, in the order it is carried out. */
export type PlacePlan = {
    sentToWaitingList: number[],
    seated: { registrationId: number, quotaId: number, promoted: boolean }[],
    slotsGiven: { registrationId: number, slotId: number }[],
    /** The users taken off the waiting list, the one joining too. */
    usersLetIn: number[],
    /** The ones to tell, which the one joining is not. */
    promoted: PromotedRegistration[],
}

type KeptQuota = Quota & { kept: Registration[], evicted: Registration[] }
type FilledQuota = { id: number, stayed: Registration[], joined: Registration[] }

/** Decides where the registrations of a variant belong, and changes nothing. */
export function planPlaces(variant: VariantPlaces, { joining, freedSlotId = null }: PlaceChange = {}): PlacePlan {
    const queue = variant.registrationsInQueueOrder
    const quotas = variant.quotas.map(quota => keepWithinPlaces(quota, queue))
    const evicted = quotas.flatMap(quota => quota.evicted)
    const candidates = queue
        .filter(registration => isWaiting(registration) || evicted.includes(registration))
        .filter(registration => holdsRequiredSeat(registration, variant.seatHolders))

    const filled = fillInOrder(quotas, candidates, freeSlotsOf(variant, quotas))
    const joined = filled.flatMap(quota => quota.joined)
    const letIn = joined.filter(isWaiting)
    const promoted = letIn.filter(registration => registration.id !== joining?.id)
    const requeued = evicted.filter(registration => !joined.includes(registration))

    const slotsGiven = eventRegistrationLib.slotsForSeated(
        variant.slots,
        filled.flatMap(quota => [...quota.stayed, ...quota.joined]),
        { joining, freedSlotIds: [freedSlotId, ...requeued.map(registration => registration.slotId)] },
    )

    return {
        sentToWaitingList: requeued.map(registration => registration.id),
        seated: filled.flatMap(quota => quota.joined.map(registration => ({
            registrationId: registration.id,
            quotaId: quota.id,
            promoted: promoted.includes(registration),
        }))),
        slotsGiven: Array.from(slotsGiven, ([registrationId, slot]) => ({ registrationId, slotId: slot.id })),
        usersLetIn: letIn.flatMap(({ userId }) => (userId === null ? [] : [userId])),
        promoted: promoted.map(({ id, userId, contact }) => (
            { id, userId, contact, slot: timesOf(slotsGiven.get(id)) }
        )),
    }
}

/** A quota with more members than places gives up its last ones, though never one who has paid. */
function keepWithinPlaces(quota: Quota, queue: Registration[]): KeptQuota {
    const members = queue.filter(registration => registration.quotaId === quota.id)
    const over = members.length - quota.places
    if (over <= 0) return { ...quota, kept: members, evicted: [] }

    const evicted = members.filter(member => !member.paid).slice(-over)
    if (evicted.length < over) {
        throw new Smorekopp(
            'BAD PARAMETERS',
            'Flere har betalt for plassen sin i kvoten enn plassene den får. Flytt eller meld av noen av dem først.'
        )
    }
    return { ...quota, kept: members.filter(member => !evicted.includes(member)), evicted }
}

/** Fills the free places of each quota from the quotas after it, nearest first, and then from the candidates. */
function fillInOrder(quotas: KeptQuota[], candidates: Registration[], freeSlots: number) {
    return quotas.reduce<FilledQuota[]>((filled, quota, index) => {
        const moved = filled.flatMap(({ joined }) => joined)
        const hasNotMoved = (registration: Registration) => !moved.includes(registration)
        const mayJoin = (registration: Registration) => (
            hasNotMoved(registration) && checkVisibility(registration.memberships, quota.visibility)
        )
        const slotsLeft = Math.max(0, freeSlots - moved.filter(registration => candidates.includes(registration)).length)

        const stayed = quota.kept.filter(hasNotMoved)
        const joined = [
            ...quotas.slice(index + 1).flatMap(later => later.kept).filter(mayJoin),
            ...candidates.filter(mayJoin).slice(0, slotsLeft),
        ].slice(0, quota.places - stayed.length)
        return [...filled, { id: quota.id, stayed, joined }]
    }, [])
}

/** Fewer than none where a server of the release before slots has seated more than there are slots. */
function freeSlotsOf({ registrationType, slots }: VariantPlaces, quotas: KeptQuota[]) {
    return registrationType === 'SLOTTED' ? slots.length - quotas.flatMap(quota => quota.kept).length : Infinity
}

/** One sent back from a place, and a guest, who can hold no seat, are not held to the seat. */
function holdsRequiredSeat(registration: Registration, seatHolders: VariantPlaces['seatHolders']) {
    return seatHolders === null
        || !isWaiting(registration)
        || registration.userId === null
        || seatHolders.has(registration.userId)
}

function isWaiting(registration: Registration) {
    return registration.state === 'WAITING_LIST'
}

function timesOf(slot: Slot | undefined): Slot | null {
    return slot ? { start: slot.start, end: slot.end } : null
}
