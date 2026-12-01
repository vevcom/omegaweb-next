'use client'
import EventLocationInput from './EventLocationInput'
import { eventAdminVisibility, eventQuotaVisibility } from './eventVisibility'
import { newQuotaSetup, newVariantSetup } from '@/services/events/setupDraft'
import { eventVariantSetupFormSchema } from '@/services/events/variants/schemas'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { Form } from '@/components/Form/Declared/Form'
import OptionCards from '@/components/UI/OptionCards'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import type { LocationMapInput } from './EventLocationInput'
import type { VariantSetup } from '@/services/events/setupDraft'
import type { VisibilityRequirement } from '@/services/visibility/types'

/** How many are registered to each saved variant and quota by its id, which the form shows and does not send. */
export type RegistrationCounts = {
    variants: Record<number, { registrations: number, waiting: number }>,
    quotas: Record<number, number>,
}

const NO_REQUIREMENTS: VisibilityRequirement[] = []

type Shape = 'NONE' | 'SHARED' | 'QUOTAS' | 'VARIANTS'

const shapes: { value: Shape, title: string, hint: string }[] = [
    { value: 'NONE', title: 'Ingen påmelding', hint: 'Folk bare møter opp' },
    { value: 'SHARED', title: 'Felles plasser', hint: 'Alle i samme kø' },
    { value: 'QUOTAS', title: 'Kvoter', hint: 'Plasser holdes av til ulike grupper' },
    { value: 'VARIANTS', title: 'Varianter', hint: 'Folk velger, for eksempel med eller uten VIP' },
]

/** The kinds of the event setup form beside every kind a form has. */
export const eventSetupKinds = {
    ...Form.kinds,
    locationMap: Form.defineKind.uncontrolled<{ writes: LocationMapInput, props: Record<never, never> }>(
        undefined,
        ({ field }) => <EventLocationInput name={field.name} defaultValue={field.initialValue} onChange={field.set} />,
    ),
    adminVisibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_REQUIREMENTS,
        ({ field }) => <eventAdminVisibility.Field
            defaultValue={requirementsOf(field.initialValue)}
            onChange={field.set}
        />,
    ),
    quotaVisibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_REQUIREMENTS,
        ({ field }) => <eventQuotaVisibility.Field
            defaultValue={requirementsOf(field.initialValue)}
            onChange={field.set}
        />,
    ),
    registrationShape: Form.defineKind.controlled<{
        writes: VariantSetup[],
        props: { eventStart: Date, counts: RegistrationCounts },
    }>(undefined, ({ field, eventStart, counts }) => {
        const variants = hasShapeOf(eventVariantSetupFormSchema, field.value) ? field.value : []
        return <OptionCards
            options={shapes.map(shape => ({ ...shape, blocked: blockedReason(shape.value, variants, counts) }))}
            value={shapeOf(variants)}
            onChange={shape => field.set(variantsInShape(shape, variants, eventStart))}
        />
    }),
}

/** Whether someone is registered to the variant, or waits for it. A new variant has no one. */
export function hasRegistrants(variantId: number | undefined, counts: RegistrationCounts) {
    const count = variantId === undefined ? undefined : counts.variants[variantId]
    return count !== undefined && count.registrations + count.waiting > 0
}

export function shapeOf(variants: VariantSetup[]): Shape {
    if (variants.length === 0) return 'NONE'
    if (variants.length > 1) return 'VARIANTS'
    return variants[0].quotas.length > 1 ? 'QUOTAS' : 'SHARED'
}

function requirementsOf(value: unknown) {
    return hasShapeOf(visibilityRequirementsSchema, value) ? value : NO_REQUIREMENTS
}

/** Why the event cannot go to the shape from here, since it would take someone's place. */
function blockedReason(shape: Shape, variants: VariantSetup[], counts: RegistrationCounts) {
    if (shape === shapeOf(variants) || shape === 'VARIANTS') return null
    if (shape === 'NONE') return variants.some(variant => hasRegistrants(variant.id, counts)) ? 'Noen er påmeldt' : null
    if (variants.slice(1).some(variant => hasRegistrants(variant.id, counts))) return 'Noen er påmeldt en annen variant'
    const otherQuotas = variants[0]?.quotas.slice(1) ?? []
    if (shape === 'SHARED' && otherQuotas.some(quota => quota.id !== undefined && (counts.quotas[quota.id] ?? 0) > 0)) {
        return 'Noen er påmeldt en annen kvote'
    }
    return null
}

function variantsInShape(shape: Shape, variants: VariantSetup[], eventStart: Date): VariantSetup[] {
    if (shape === 'NONE') return []
    const first = variants.at(0) ?? newVariantSetup(shape === 'VARIANTS' ? 'Variant 1' : 'Påmelding', eventStart)
    if (shape === 'VARIANTS') {
        return variants.length > 1 ? variants : [first, newVariantSetup('Variant 2', eventStart, first)]
    }
    // A variant can be saved without quotas, though the form never leaves one so.
    const firstQuota = first.quotas.at(0) ?? newQuotaSetup('Påmelding')
    if (shape === 'SHARED') {
        const places = first.quotas.some(quota => quota.places === undefined)
            ? undefined
            : first.quotas.reduce((sum, quota) => sum + (quota.places ?? 0), 0)
        return [{ ...first, quotas: [{ ...firstQuota, places }] }]
    }
    if (first.quotas.length > 1) return [first]
    return [{ ...first, quotas: [{ ...firstQuota, name: 'Kvote 1' }, newQuotaSetup('Kvote 2')] }]
}
