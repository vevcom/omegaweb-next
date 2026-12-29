'use client'
import EventLocationInput from './EventLocationInput'
import EventSlotPlacing from './EventSlotPlacing'
import LinkedEventPicker from './LinkedEventPicker'
import { eventAdminVisibility, eventQuotaVisibility } from './eventVisibility'
import { newFirstVariantSetup, newQuotaSetup, newVariantSetup } from '@/services/events/setupDraft'
import { placesOf } from '@/services/events/quotas/placesOf'
import { eventVariantSetupFormSchema } from '@/services/events/variants/schemas'
import { Form } from '@/components/Form/Form'
import CompanyPicker from '@/components/Company/CompanyPicker'
import DateInput from '@/components/UI/DateInput'
import OptionCards from '@/components/UI/OptionCards'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { useLayoutEffect, useRef, useState } from 'react'
import type { LocationMapInput } from './EventLocationInput'
import type { LinkedEventPickerProps } from './LinkedEventPicker'
import type { CompanyPickerProps } from '@/components/Company/CompanyPicker'
import type { FirstVariantSetup } from '@/services/events/firstSetup'
import type { VariantSetup } from '@/services/events/setupDraft'
import type { Slot, SlotBoard, SlotPlacingSetup } from '@/services/events/slots/types'
import type { EventRegistrationType } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

/** How many are registered to each saved variant and quota by its id, which the form shows and does not send. */
export type RegistrationCounts = {
    variants: Record<number, { registrations: number, waiting: number }>,
    quotas: Record<number, number>,
}

type Shape = 'NONE' | 'SHARED' | 'QUOTAS' | 'VARIANTS'

const shapes: { value: Shape, title: string, hint: string }[] = [
    { value: 'NONE', title: 'Ingen påmelding', hint: 'Folk bare møter opp' },
    { value: 'SHARED', title: 'Felles plasser', hint: 'Alle i samme kø' },
    { value: 'QUOTAS', title: 'Kvoter', hint: 'Plasser holdes av til ulike grupper' },
    { value: 'VARIANTS', title: 'Varianter', hint: 'Folk velger, for eksempel med eller uten VIP' },
]

const registrationTypes: { value: EventRegistrationType, title: string, hint: string }[] = [
    { value: 'LIST', title: 'Liste', hint: 'Plassene fylles i den rekkefølgen folk melder seg på' },
    { value: 'SLOTTED', title: 'Tidsluker', hint: 'Hver får sin egen tid, for eksempel til et intervju' },
]

/** The kinds of the event setup form beside every kind a form has. */
export const eventSetupKinds = {
    ...Form.kinds,
    locationMap: Form.defineKind.uncontrolled<{ writes: LocationMapInput, props: Record<never, never> }>(
        undefined,
        ({ field }) => <EventLocationInput name={field.name} defaultValue={field.initialValue} onChange={field.set} />,
    ),
    // Null takes the company away, and a pick or a removal leaves the field.
    company: Form.defineKind.controlled<{ writes: number | null, props: CompanyPickerProps }>(
        undefined,
        ({ label, field, known }) => <CompanyPicker
            label={label}
            known={known}
            picked={typeof field.value === 'number' ? field.value : null}
            onPick={companyId => {
                field.set(companyId)
                field.leave()
            }}
        />,
    ),
    // Undefined leaves the link as it is saved, and null takes it away. A pick or a removal leaves the field.
    linkedEvent: Form.defineKind.controlled<{ writes: number | null | undefined, props: LinkedEventPickerProps }>(
        undefined,
        ({ label, field, saved, linkable }) => <LinkedEventPicker
            label={label}
            saved={saved}
            linkable={linkable}
            picked={typeof field.value === 'number' || field.value === null ? field.value : undefined}
            onPick={eventId => {
                field.set(eventId)
                field.leave()
            }}
        />,
    ),
    adminVisibility: eventAdminVisibility.kind,
    quotaVisibility: eventQuotaVisibility.kind,
    registrationShape: Form.defineKind.controlled<{
        writes: VariantSetup[],
        props: {
            eventStart: Date,
            counts: RegistrationCounts,
            /** What the kind of the event gives its first variant. */
            firstVariant: FirstVariantSetup,
        },
    }>(undefined, ({ field, eventStart, counts, firstVariant }) => {
        const variants = hasShapeOf(eventVariantSetupFormSchema, field.value) ? field.value : []
        return <OptionCards
            options={shapes.map(shape => ({ ...shape, blocked: blockedReason(shape.value, variants, counts) }))}
            value={shapeOf(variants)}
            onChange={shape => field.set(variantsInShape(shape, variants, eventStart, firstVariant))}
        />
    }),
    registrationType: Form.defineKind.controlled<{ writes: EventRegistrationType, props: { registered: boolean } }>(
        undefined,
        ({ field, registered }) => {
            const chosen = field.value === 'SLOTTED' ? 'SLOTTED' : 'LIST'
            return <OptionCards
                options={registrationTypes.map(type => ({
                    ...type,
                    blocked: type.value !== chosen && registered ? 'Varianten har påmeldte' : null,
                }))}
                value={chosen}
                onChange={field.set}
            />
        },
    ),
    slotsStart: Form.defineKind.uncontrolled<{ writes: Date, props: Omit<SlotsStartProps, keyof SlotsStartBinding> }>(
        undefined,
        ({ field, ...props }) => <SlotsStart
            {...props}
            initialValue={field.initialValue instanceof Date ? field.initialValue : null}
            onChange={field.set}
            onBlur={field.leave}
        />,
    ),
    // Held in the form beside the start, and not by the field of the start, which is made anew as the variant is made
    // a list and slotted again, or the event is given several variants.
    slotsStartFollows: Form.defineKind.controlled<{ writes: boolean, props: SlotsStartFollowsProps }>(
        undefined,
        ({ field, children }) => children(field.value === true, () => field.set(false)),
    ),
    slotPlaces: Form.defineKind.controlled<{ writes: number, props: { slotCount: number | null } }>(
        undefined,
        ({ field, slotCount }) => <SlotPlaces places={field.value} slotCount={slotCount} onFollow={field.setShown} />,
    ),
    slotPlacing: Form.defineKind.controlled<{ writes: SlotPlacingSetup, props: { slots: Slot[] | null, board: SlotBoard } }>(
        undefined,
        ({ field, slots, board }) => <EventSlotPlacing
            held={field.value}
            slots={slots}
            board={board}
            onChoose={field.set}
            onFollow={field.setShown}
        />,
    ),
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

function variantsInShape(
    shape: Shape,
    variants: VariantSetup[],
    eventStart: Date,
    firstVariant: FirstVariantSetup,
): VariantSetup[] {
    if (shape === 'NONE') return []
    const first = variants.at(0)
        ?? newFirstVariantSetup(shape === 'VARIANTS' ? 'Variant 1' : 'Påmelding', eventStart, firstVariant)
    if (shape === 'VARIANTS') {
        return variants.length > 1 ? variants : [first, newVariantSetup('Variant 2', eventStart, first)]
    }
    // A variant can be saved without quotas, though the form never leaves one so.
    const firstQuota = first.quotas.at(0) ?? newQuotaSetup('Påmelding')
    if (shape === 'SHARED') {
        const places = first.quotas.some(quota => quota.places === undefined)
            ? undefined
            : placesOf(first.quotas)
        return [{ ...first, quotas: [{ ...firstQuota, places }] }]
    }
    if (first.quotas.length > 1) return [first]
    return [{ ...first, quotas: [{ ...firstQuota, name: 'Kvote 1' }, newQuotaSetup('Kvote 2')] }]
}

type SlotsStartFollowsProps = { children: (follows: boolean, stopFollowing: () => void) => ReactNode }

type SlotsStartBinding = { label: string, initialValue: Date | null, onChange: (start: Date) => void, onBlur: () => void }

type SlotsStartProps = SlotsStartBinding & {
    /** Where the event starts, once it has a time. */
    suggested: Date | null,
    follows: boolean,
    onSetByHand: () => void,
}

/**
 * When the first slot starts. A variant made slotted has no start, and is given the suggested one once
 * there is one. It follows the time of the event from then on, until it is set or emptied by hand or
 * saved. One that has been emptied is left empty.
 */
function SlotsStart({
    label,
    initialValue,
    suggested,
    follows,
    onSetByHand,
    onChange,
    onBlur,
}: SlotsStartProps) {
    const [start, setStart] = useState(initialValue)
    if (follows && suggested && suggested.getTime() !== start?.getTime()) setStart(suggested)

    const heldRef = useRef(initialValue)
    useLayoutEffect(() => {
        if (!start || heldRef.current === start) return
        heldRef.current = start
        onChange(start)
    }, [start, onChange])

    return <DateInput
        // Made anew with each start it is given. React hears nothing when an input is emptied that was empty as it
        // was made, so without this the form would still hold a start the field no longer shows.
        key={start?.getTime()}
        label={label}
        includeTime
        required
        defaultValue={start && !Number.isNaN(start.getTime()) ? start : undefined}
        onChange={event => {
            onSetByHand()
            onChange(dateOfInputValue(event.target.value) ?? new Date(NaN))
        }}
        onBlur={onBlur}
    />
}

/**
 * The places of the one quota of a slotted variant, which follow its slots. The form holds them too, since they are
 * what a list, a second quota and a schedule that gives no slots go on from.
 */
function SlotPlaces({ places, slotCount, onFollow }: {
    places: unknown,
    /** Null while the schedule of the variant gives no slots. */
    slotCount: number | null,
    onFollow: (places: number) => void,
}) {
    useLayoutEffect(() => {
        if (slotCount !== null && places !== slotCount) onFollow(slotCount)
    }, [places, slotCount, onFollow])

    return <span className="tabular-nums">{slotCount === null ? 'Én per tidsluke' : `${slotCount}, én per tidsluke`}</span>
}
