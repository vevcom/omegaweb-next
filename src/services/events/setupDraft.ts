import { sameSlots, slotScheduleSetupOf, slotsOrProblem } from './slots/schedule'
import { changedFields } from '@/lib/changedFields'
import { amountInKroner } from '@/lib/currency/convert'
import type { FirstVariantSetup } from './firstSetup'
import type { EventSetupChecked } from './setupChecks'
import type { Slot, SlotBoard, SlotPlacingSetup, SlotSchedule, SlotScheduleSetup } from './slots/types'
import type { eventVariantSetupFormSchema } from './variants/schemas'
import type { EventVariantExpanded } from './variants/types'
import type { EventCanView, EventVariant } from '@/prisma-generated-pn-types'
import type { VisibilityMatrix, VisibilityRequirement } from '@/services/visibility/types'
import type { z } from 'zod'

/** A variant as the form on the event's page holds it, with its quotas: what the save takes, the price in kroner. */
export type VariantSetup = z.input<typeof eventVariantSetupFormSchema>[number]

export type QuotaSetup = VariantSetup['quotas'][number]

/** The variants of an event as the form starts from them. */
export function variantSetupsOf(variants: EventVariantExpanded[]): VariantSetup[] {
    return variants.map(variant => ({
        id: variant.id,
        name: variant.name,
        description: variant.description ?? undefined,
        registrationType: variant.registrationType,
        ...periodsAndPriceOf(variant),
        ...slotScheduleSetupOf(variant.slotSchedule),
        requeueUnpaidRegistrations: variant.requeueUnpaidRegistrations,
        quotas: variant.quotas.map(quota => ({
            id: quota.id,
            name: quota.name,
            places: quota.places,
            visibilityRequirements: quota.visibility.requirements,
        })),
    }))
}

/** The slots of a variant as the form holds it. Null for a list, and for a schedule that gives none. */
export function slotsOfSetup(variant: VariantSetup): Slot[] | null {
    return variant.registrationType === 'SLOTTED' ? slotsOrProblem(variant).slots : null
}

/**
 * The places of a slotted variant with one quota, which has one for each slot, and no count while the schedule gives
 * no slots. Null where the places are typed: those of a list, and of several quotas, which share the slots out by hand.
 */
export function placesFromSlots(variant: VariantSetup): { count: number | null } | null {
    if (variant.registrationType !== 'SLOTTED' || variant.quotas.length !== 1) return null
    return { count: slotsOfSetup(variant)?.length ?? null }
}

/** A slotted variant as it is saved: its schedule, and its slots with who holds each. */
export type SavedSlots = { schedule: SlotSchedule | null, board: SlotBoard }

/**
 * The slots of the variant as the form holds it when the save would replace the saved ones while
 * someone holds one of those, so that they must be placed in the new ones: the schedule is changed,
 * and gives other slots. Null otherwise.
 */
export function slotsToPlaceIn(variant: VariantSetup, { schedule: saved, board }: SavedSlots): Slot[] | null {
    if (variant.registrationType !== 'SLOTTED' || board.slots.every(slot => slot.holder === null)) return null
    const { slots, schedule } = slotsOrProblem(variant)
    if (!slots) return null
    // A schedule saved as it is keeps its slots, whatever it would give now.
    if (saved && Object.keys(changedFields(saved, schedule)).length === 0) return null
    return sameSlots(board.slots, slots) ? null : slots
}

type SlotChoice = Pick<SlotPlacingSetup, 'removeEveryone' | 'chosen'>

/** The placing of the variant as the form holds it: what is chosen, and what that comes to with the slots to place in. */
export function slotPlacingSetupOf(choice: SlotChoice, board: SlotBoard, slotsToPlace: Slot[] | null): SlotPlacingSetup {
    const { removeEveryone, chosen } = choice
    if (!slotsToPlace) return { removeEveryone, chosen, placing: null }
    const placements = placementsIn(slotsToPlace, board, chosen)
    return {
        removeEveryone,
        chosen,
        placing: removeEveryone ? {
            removeEveryone,
            registrationIds: [...placements.map(({ registrationId }) => registrationId), ...board.withoutSlot],
        } : {
            removeEveryone,
            placements: placements.map(({ registrationId, slotStart }) => ({ registrationId, slotStart })),
        },
    }
}

/**
 * Where each who holds a saved slot is placed among the slots given: where it was chosen, while
 * that is the waiting list or one of the slots, and otherwise in the slot that starts when theirs
 * did, or else the earliest one left, in the order of their slots. Whoever is left without one waits.
 */
export function placementsIn(slots: Slot[], board: SlotBoard, chosen: SlotChoice['chosen']) {
    const startsAt = (start: Date) => (slot: Slot) => slot.start.getTime() === start.getTime()
    const holders = board.slots.flatMap(({ holder, start, end }) => (holder ? [{ ...holder, slot: { start, end } }] : []))
    const starts = new Map<number, Date | null>()
    for (const { registrationId } of holders) {
        const choice = chosen.find(placement => placement.registrationId === registrationId)
        if (choice && (choice.slotStart === null || slots.some(startsAt(choice.slotStart)))) {
            starts.set(registrationId, choice.slotStart)
        }
    }
    const taken = new Set(Array.from(starts.values(), start => start?.getTime()))
    const place = (registrationId: number, slot: Slot | undefined) => {
        starts.set(registrationId, slot?.start ?? null)
        if (slot) taken.add(slot.start.getTime())
    }
    const isFree = (slot: Slot) => !taken.has(slot.start.getTime())
    for (const { registrationId, slot } of holders) {
        const same = slots.filter(isFree).find(startsAt(slot.start))
        if (!starts.has(registrationId) && same) place(registrationId, same)
    }
    for (const { registrationId } of holders) {
        if (!starts.has(registrationId)) place(registrationId, slots.find(isFree))
    }
    return holders.map(holder => ({ ...holder, slotStart: starts.get(holder.registrationId) ?? null }))
}

/** A new quota. */
export function newQuotaSetup(name: string, visibilityRequirements: VisibilityRequirement[] = []): QuotaSetup {
    return { name, places: 0, visibilityRequirements }
}

/** A new variant. It starts out like the one given, if any, and otherwise open from now until the event starts. */
export function newVariantSetup(name: string, eventStart: Date, like?: VariantSetup): VariantSetup {
    const registrationStart = like?.registrationStart ?? new Date()
    const registrationEnd = like?.registrationEnd ?? eventStart
    return withPlacesOfSlots({
        name,
        registrationType: like?.registrationType ?? 'LIST',
        registrationStart,
        registrationEnd,
        takesPayment: false,
        paymentStart: registrationStart,
        paymentEnd: registrationEnd,
        requeueUnpaidRegistrations: false,
        ...(like ? slotScheduleSetupIn(like) : slotScheduleSetupOf(null)),
        slotsStartFollows: true,
        quotas: [newQuotaSetup('Påmelding', like?.quotas[0]?.visibilityRequirements)],
    })
}

/** The first variant of an event, which starts out as the event's kind gives. */
export function newFirstVariantSetup(name: string, eventStart: Date, ofKind: FirstVariantSetup): VariantSetup {
    const variant = withPlacesOfSlots({
        ...newVariantSetup(name, eventStart),
        registrationType: ofKind.registrationType,
        ...slotScheduleSetupOf(ofKind.slotSchedule),
        slotsStartFollows: true,
    })
    if (!ofKind.registrationPeriod) return variant
    const { registrationStart, registrationEnd } = ofKind.registrationPeriod
    return { ...variant, registrationStart, registrationEnd, paymentStart: registrationStart, paymentEnd: registrationEnd }
}

/**
 * What the soft check of publishing reads of an event as it is saved, which is what the form on its
 * page starts from.
 */
export function eventSetupCheckedOf(event: SavedSetup, adminVisibility: VisibilityMatrix): EventSetupChecked {
    return {
        location: event.location,
        eventStart: event.eventStart,
        eventEnd: event.eventEnd,
        canBeViewedBy: event.canBeViewedBy,
        ledgerAccountSelection: event.ledgerAccount?.id ?? null,
        variants: event.variants.map(variant => ({
            name: variant.name,
            registrationType: variant.registrationType,
            ...periodsAndPriceOf(variant),
            ...slotScheduleSetupOf(variant.slotSchedule),
            quotas: variant.quotas.map(quota => ({ places: quota.places })),
        })),
        adminRequirements: adminVisibility.requirements,
    }
}

/** The event as it is saved, with as much of it as the soft check of publishing reads. */
type SavedSetup = {
    location: string | null,
    eventStart: Date,
    eventEnd: Date,
    canBeViewedBy: EventCanView,
    ledgerAccount: { id: number } | null,
    variants: (SavedPeriodsAndPrice & Pick<EventVariant, 'name' | 'registrationType'> & {
        slotSchedule: SlotSchedule | null,
        quotas: { places: number }[],
    })[],
}

type SavedPeriodsAndPrice = Pick<
    EventVariant, 'registrationStart' | 'registrationEnd' | 'takesPayment' | 'price' | 'paymentStart' | 'paymentEnd'
>

/**
 * The periods and the price of a saved variant as the form holds them, the price in kroner. One that
 * takes no payment has its registration period as its payment period, so that turning payment on offers it.
 */
function periodsAndPriceOf(variant: SavedPeriodsAndPrice) {
    return {
        registrationStart: variant.registrationStart,
        registrationEnd: variant.registrationEnd,
        takesPayment: variant.takesPayment,
        price: variant.price === null ? undefined : amountInKroner(variant.price),
        paymentStart: variant.paymentStart ?? (variant.takesPayment ? undefined : variant.registrationStart),
        paymentEnd: variant.paymentEnd ?? (variant.takesPayment ? undefined : variant.registrationEnd),
    }
}

function slotScheduleSetupIn(variant: VariantSetup) {
    const { slotsStart, slotsStartFollows, slotMinutes, breakMinutes, totalMinutes } = variant
    const { longBreaks, longBreakEveryMinutes, longBreakMinutes } = variant
    return {
        slotsStart,
        slotsStartFollows,
        slotMinutes,
        breakMinutes,
        totalMinutes,
        longBreaks,
        longBreakEveryMinutes,
        longBreakMinutes,
    } satisfies Record<keyof SlotScheduleSetup, unknown>
}

/** The variant with the places its slots give it, and as it is where they give none. */
export function withPlacesOfSlots(variant: VariantSetup): VariantSetup {
    const places = placesFromSlots(variant)?.count ?? null
    return places === null ? variant : { ...variant, quotas: [{ ...variant.quotas[0], places }] }
}
