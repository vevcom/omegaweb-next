import { eventCanBeViewedByOptions } from './constants'
import type { EventSetup } from './publishProblems'
import type { eventVariantSetupFormSchema } from './variants/schemas'
import type { EventVariantExpanded } from './variants/types'
import type { VisibilityMatrix, VisibilityRequirement } from '@/services/visibility/types'
import type { z } from 'zod'

/** A variant as the form on the event's page holds it, with its quotas: what the save takes, the price in kroner. */
export type VariantSetup = z.input<typeof eventVariantSetupFormSchema>[number]

export type QuotaSetup = VariantSetup['quotas'][number]

/**
 * The variants of an event as the form starts from them. One that takes no payment starts with its
 * registration period as its payment period, so that turning payment on offers it.
 */
export function variantSetupsOf(variants: EventVariantExpanded[]): VariantSetup[] {
    return variants.map(variant => ({
        id: variant.id,
        name: variant.name,
        description: variant.description ?? undefined,
        registrationStart: variant.registrationStart,
        registrationEnd: variant.registrationEnd,
        takesPayment: variant.takesPayment,
        price: variant.price === null ? undefined : variant.price / 100,
        paymentStart: variant.paymentStart ?? (variant.takesPayment ? undefined : variant.registrationStart),
        paymentEnd: variant.paymentEnd ?? (variant.takesPayment ? undefined : variant.registrationEnd),
        requeueUnpaidRegistrations: variant.requeueUnpaidRegistrations,
        quotas: variant.quotas.map(quota => ({
            id: quota.id,
            name: quota.name,
            places: quota.places,
            visibilityRequirements: quota.visibility.requirements,
        })),
    }))
}

/** A new quota. */
export function newQuotaSetup(name: string, visibilityRequirements: VisibilityRequirement[] = []): QuotaSetup {
    return { name, places: 0, visibilityRequirements }
}

/** A new variant. It starts out like the one given, if any, and otherwise open from now until the event starts. */
export function newVariantSetup(name: string, eventStart: Date, like?: VariantSetup): VariantSetup {
    const registrationStart = like?.registrationStart ?? new Date()
    const registrationEnd = like?.registrationEnd ?? eventStart
    return {
        name,
        registrationStart,
        registrationEnd,
        takesPayment: false,
        paymentStart: registrationStart,
        paymentEnd: registrationEnd,
        requeueUnpaidRegistrations: false,
        quotas: [newQuotaSetup('Påmelding', like?.quotas[0]?.visibilityRequirements)],
    }
}

/**
 * What the setup checks take, read from the values of the form. `saved` is the event as it is
 * saved, for what the form has no field for.
 */
export function eventSetupOf(
    values: {
        location?: string | null,
        eventStart?: Date,
        eventEnd?: Date,
        canBeViewedBy?: string,
        ledgerAccountSelection?: number | null,
        variants?: VariantSetup[],
        adminRequirements?: VisibilityRequirement[],
    },
    saved: Pick<EventSetup, 'eventStart' | 'eventEnd' | 'canBeViewedBy' | 'ledgerAccount'> & {
        adminVisibility: VisibilityMatrix,
    },
): EventSetup {
    return {
        location: values.location ?? null,
        eventStart: values.eventStart ?? saved.eventStart,
        eventEnd: values.eventEnd ?? saved.eventEnd,
        canBeViewedBy: eventCanBeViewedByOptions.find(option => option.value === values.canBeViewedBy)?.value
            ?? saved.canBeViewedBy,
        // An account left unpicked keeps the one the event has, as the save does.
        ledgerAccount: saved.ledgerAccount
            ?? (typeof values.ledgerAccountSelection === 'number' ? { id: values.ledgerAccountSelection } : null),
        variants: (values.variants ?? []).map(variant => ({
            name: variant.name,
            registrationStart: variant.registrationStart ?? null,
            registrationEnd: variant.registrationEnd ?? null,
            takesPayment: variant.takesPayment ?? false,
            price: variant.price,
            paymentStart: variant.paymentStart ?? null,
            paymentEnd: variant.paymentEnd ?? null,
            quotas: variant.quotas.map(quota => ({ places: quota.places })),
        })),
        // Not a field of the form when who administrates the event could not be read.
        adminVisibility: values.adminRequirements ? { requirements: values.adminRequirements } : saved.adminVisibility,
    }
}
