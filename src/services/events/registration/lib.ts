import { PAYMENT_HOURS_AFTER_PROMOTION, REGISTRATION_READER_TYPE } from './constants'
import type { PlaceChange } from './fixState'
import type { DotPunishment, EventRegistrationPageCursor, EventRegistrationPageDetails } from './types'
import type { SlotChange } from '@/services/events/slots/types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const eventRegistrationLib = {
    ofEvent,
    ofVariant,
    seatedInEvent,
    waitingInEvent,
    waitingInVariant,
    queuedAhead,
    queuedBehind,
    queueSegmentFilter,
    notAttendedFilter,
    pageCursor,
    variantsNamed,
    linkedEventSeatRefusal,
    slotsForSeated,
    isToldOf,
    noShowDotsOf,
    paymentDeadline,
    withPaymentDeadline,
    hasClosed,
    periodFor,
    minutesHeldBackBy,
} as const

type QueueSpot = { id: number, queuedAt: Date }

function ofEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }] }
}

function ofVariant(variantId: number): Prisma.EventRegistrationWhereInput {
    return { OR: [{ quota: { variantId } }, { waitingListVariantId: variantId }] }
}

function seatedInEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'IN_QUOTA', quota: { variant: { eventId } } }
}

function waitingInEvent(eventId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'WAITING_LIST', waitingListVariant: { eventId } }
}

function waitingInVariant(variantId: number): Prisma.EventRegistrationWhereInput {
    return { state: 'WAITING_LIST', waitingListVariantId: variantId }
}

function queuedAhead(spot: QueueSpot): Prisma.EventRegistrationWhereInput {
    return {
        OR: [
            { queuedAt: { lt: spot.queuedAt } },
            { queuedAt: spot.queuedAt, id: { lt: spot.id } },
        ],
    }
}

function queuedBehind(spot: QueueSpot): Prisma.EventRegistrationWhereInput {
    return {
        OR: [
            { queuedAt: { gt: spot.queuedAt } },
            { queuedAt: spot.queuedAt, id: { gt: spot.id } },
        ],
    }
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

function notAttendedFilter(eventId: number): Prisma.EventRegistrationWhereInput {
    return { ...seatedInEvent(eventId), attendedAt: null }
}

/**
 * What the pages of the registrations of an event go on from after this one. One on the waiting list has no quota, and
 * the waiting list is not sorted by it, so its `quotaOrder` says nothing.
 */
function pageCursor({ id, queuedAt, quota, waitingListVariant }: {
    id: number,
    queuedAt: Date,
    quota: { order: number, variant: { order: number } } | null,
    waitingListVariant: { order: number } | null,
}): EventRegistrationPageCursor {
    return {
        variantOrder: (quota?.variant ?? waitingListVariant)?.order ?? 0,
        quotaOrder: quota?.order ?? 0,
        queuedAt,
        id,
    }
}

function variantsNamed(eventId: number, variantId: number | undefined): Prisma.EventVariantWhereInput {
    return { eventId, ...(variantId === undefined ? {} : { id: variantId }) }
}

/**
 * Why a user without a seat on the linked event an event requires one on may not register,
 * naming the linked event only to one who may see it.
 */
function linkedEventSeatRefusal(linkedEvent: { name: string } | null) {
    return linkedEvent
        ? `Du må ha plass på ${linkedEvent.name} for å melde deg på. En plass på ventelisten holder ikke.`
        : 'Du kan ikke melde deg på dette arrangementet.'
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

/** Whether a change is one to tell the registrant of: a removal, or a slot that is not the same as before. */
function isToldOf(change: SlotChange) {
    if (change.removed || !change.before || !change.after) return true
    return change.before.start.getTime() !== change.after.start.getTime()
        || change.before.end.getTime() !== change.after.end.getTime()
}

function noShowDotsOf(eventId: number) {
    return { eventId, eventReason: 'NO_SHOW' } satisfies Prisma.DotWhereInput
}

/**
 * Someone let in from the waiting list late still gets time to pay, even past the variant's end.
 * The time counts from when payment opens, so someone let in before that gets all of it.
 */
function paymentDeadline(paymentStart: Date, paymentEnd: Date, promotedAt: Date | null) {
    if (!promotedAt) return paymentEnd
    const windowStart = Math.max(promotedAt.getTime(), paymentStart.getTime())
    const afterPromotion = windowStart + PAYMENT_HOURS_AFTER_PROMOTION * 60 * 60 * 1000
    return new Date(Math.max(paymentEnd.getTime(), afterPromotion))
}

/** A registration as it is read: when it must be paid by, in place of when it was promoted. Null without payment. */
function withPaymentDeadline<Registration extends { promotedAt: Date | null }>(
    { promotedAt, ...registration }: Registration,
    variant: { paymentStart: Date | null, paymentEnd: Date | null },
): Omit<Registration, 'promotedAt'> & { paymentDeadline: Date | null } {
    return {
        ...registration,
        paymentDeadline: variant.paymentStart && variant.paymentEnd
            ? paymentDeadline(variant.paymentStart, variant.paymentEnd, promotedAt)
            : null,
    }
}

function hasClosed({ registrationEnd }: { registrationEnd: Date }, now: Date) {
    return registrationEnd < now
}

/** The registration period as it stands now, for one held back past its start by their dots when that is given. */
function periodFor(
    variant: { registrationStart: Date, registrationEnd: Date },
    { now, minutesHeldBack = 0 }: { now: Date, minutesHeldBack?: number },
): { state: 'CLOSED' | 'NOT_OPEN' | 'OPEN', opensAt: Date } {
    const opensAt = new Date(variant.registrationStart.getTime() + minutesHeldBack * 60 * 1000)
    if (hasClosed(variant, now)) return { state: 'CLOSED', opensAt }
    return { state: opensAt > now ? 'NOT_OPEN' : 'OPEN', opensAt }
}

function minutesHeldBackBy(punishment: DotPunishment | null) {
    return punishment?.type === 'timeout' ? punishment.punishmentMinutes : 0
}
