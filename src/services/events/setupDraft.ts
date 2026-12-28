import { slotScheduleSetupOf, slotsOrProblem } from './slots/schedule'
import type { FirstVariantSetup } from './firstSetup'
import type { EventSetupChecked } from './setupChecks'
import type { Slot, SlotSchedule, SlotScheduleSetup } from './slots/types'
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
        price: variant.price === null ? undefined : variant.price / 100,
        paymentStart: variant.paymentStart ?? (variant.takesPayment ? undefined : variant.registrationStart),
        paymentEnd: variant.paymentEnd ?? (variant.takesPayment ? undefined : variant.registrationEnd),
    }
}

function slotScheduleSetupIn(variant: VariantSetup): SlotScheduleSetup {
    const { slotsStart, slotMinutes, breakMinutes, totalMinutes } = variant
    const { longBreaks, longBreakEveryMinutes, longBreakMinutes } = variant
    return {
        slotsStart,
        slotMinutes,
        breakMinutes,
        totalMinutes,
        longBreaks,
        longBreakEveryMinutes,
        longBreakMinutes,
    }
}

/** A slotted variant with one quota has a place in it for each slot. With several they are shared out by hand. */
export function withPlacesOfSlots(variant: VariantSetup): VariantSetup {
    const slots = slotsOfSetup(variant)
    if (!slots || variant.quotas.length !== 1) return variant
    return { ...variant, quotas: [{ ...variant.quotas[0], places: slots.length }] }
}
