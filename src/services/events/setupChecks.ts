import { hasNoAdministrators } from './auth'
import { isNoInstant } from './variants/schemas'
import { placesOf } from './quotas/placesOf'
import { slotsInWords } from './slots/display'
import { slotsOrProblem, wholeMinute } from './slots/schedule'
import { defineSoftCheck } from '@/services/softCheck'
import type { SlotScheduleSetup } from './slots/types'
import type { LinkedEvent } from './types'
import type { EventCanView, EventRegistrationType } from '@/prisma-generated-pn-types'
import type { VisibilityRequirement } from '@/services/visibility/types'

/**
 * Everything to point out about how an event is set up, as the form on its page holds it, which is
 * the soft check of publishing it: what is `missing` stands in the way of publishing. Each finding
 * is put on the field where it is put right.
 */
export const eventSetupChecks = defineSoftCheck<EventSetupChecked>({
    location: true,
    eventStart: true,
    eventEnd: true,
    canBeViewedBy: true,
    ledgerAccountSelection: true,
    variants: true,
    adminRequirements: true,
}, (setup, flag) => {
    const variants = setup.variants ?? []
    const { eventStart, eventEnd } = setup
    if (!isInstant(eventStart) || !isInstant(eventEnd) || hasNoTime({ eventStart, eventEnd }) || eventStart > eventEnd) {
        flag('missing', ['eventEnd'], 'Sett når arrangementet starter og slutter.')
    }
    if (!setup.location?.trim()) flag('missing', ['location'], 'Sett hvor arrangementet er.')
    if (setup.canBeViewedBy === 'CAN_REGISTER' && !variants.some(variant => variant.quotas.length > 0)) {
        flag('missing', ['canBeViewedBy'], 'Bare de som kan melde seg på ser arrangementet, men det har ingen kvoter.')
    }
    if (hasNoAdministrators({ requirements: setup.adminRequirements ?? [] })) {
        flag('missing', ['adminRequirements'], 'Velg hvem som kan administrere arrangementet.')
    }
    if (variants.some(variant => variant.takesPayment) && typeof setup.ledgerAccountSelection !== 'number') {
        flag('missing', ['ledgerAccountSelection'], 'Arrangementet tar betaling, men er ikke knyttet til en konto.')
    }

    variants.forEach((variant, index) => {
        const name = variants.length > 1 ? `${variant.name}: ` : ''
        if (!isInstant(variant.registrationStart) || !isInstant(variant.registrationEnd)) {
            const unset = isInstant(variant.registrationStart) ? 'registrationEnd' : 'registrationStart'
            flag('missing', ['variants', index, unset], `${name}Påmeldingsperioden må settes.`)
        } else if (variant.registrationStart >= variant.registrationEnd) {
            flag('missing', ['variants', index, 'registrationEnd'], `${name}Påmeldingen slutter før den starter.`)
        } else if (eventStart && variant.registrationEnd > eventStart) {
            flag('warning', ['variants', index, 'registrationEnd'],
                `${name}Påmeldingen slutter etter at arrangementet har startet.`)
        }
        if (variant.registrationType === 'SLOTTED') {
            slotFindings(setup, variant).forEach(({ path, message }) => (
                flag('missing', ['variants', index, ...path], `${name}${message}`)
            ))
        } else if (variant.quotas.every(quota => !quota.places)) {
            flag('warning', ['variants', index, 'quotas', 0, 'places'], `${name}Ingen plasser er satt.`)
        }
        if (!variant.takesPayment) return
        if (!variant.price) flag('missing', ['variants', index, 'price'], `${name}Prisen mangler.`)
        if (!isInstant(variant.paymentStart) || !isInstant(variant.paymentEnd)) {
            const unset = isInstant(variant.paymentStart) ? 'paymentEnd' : 'paymentStart'
            flag('missing', ['variants', index, unset], `${name}Betalingsperioden må settes.`)
        } else if (variant.paymentStart >= variant.paymentEnd) {
            flag('missing', ['variants', index, 'paymentEnd'], `${name}Betalingen slutter før den starter.`)
        } else if (variant.registrationEnd && variant.paymentEnd < variant.registrationEnd) {
            flag('warning', ['variants', index, 'paymentEnd'], `${name}Betalingsfristen er før påmeldingen stenger.`)
        }
    })
})

/**
 * What stands in the way of publishing an event, in the linked event it requires a seat on:
 * without a seat there to take, no one could register. No form holds it, so it is beside the soft
 * check. Of a linked event hidden from the one it is said to, it is said only that it is not ready.
 */
export function requiredLinkedEventProblems({ published, takesRegistration, hidden = false }: {
    hidden?: boolean,
} & Pick<LinkedEvent, 'published' | 'takesRegistration'>): string[] {
    if (published && takesRegistration) return []
    if (hidden) return ['Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.']
    return [
        ...(published ? [] : ['Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.']),
        ...(takesRegistration ? [] : ['Påmeldingen krever plass på bedriftspresentasjonen, som ikke tar påmelding.']),
    ]
}

/**
 * What the soft check of publishing an event reads of it, as the form on its page holds it, and the
 * account as a save would leave it.
 */
export type EventSetupChecked = {
    location?: string | null,
    eventStart?: Date,
    eventEnd?: Date,
    canBeViewedBy?: EventCanView,
    ledgerAccountSelection?: number | null,
    variants?: VariantSetupChecked[],
    adminRequirements?: VisibilityRequirement[],
}

/**
 * A new event is given a start and an end at the same instant, since the database requires both.
 * Until they are set apart it has no time.
 */
export function hasNoTime(event: { eventStart: Date, eventEnd: Date }) {
    return event.eventStart.getTime() === event.eventEnd.getTime()
}

/** Whether the event is under way or over. One with no time has not started, whatever instant it was given. */
export function hasStarted(event: { eventStart: Date, eventEnd: Date }) {
    return !hasNoTime(event) && event.eventStart <= new Date()
}

/** A variant as the checks read it. A date the form has emptied is null or no instant, and the price is in kroner. */
type VariantSetupChecked = SlotScheduleSetup & {
    name: string,
    registrationType?: EventRegistrationType,
    registrationStart?: Date | null,
    registrationEnd?: Date | null,
    takesPayment?: boolean,
    price?: number | null,
    paymentStart?: Date | null,
    paymentEnd?: Date | null,
    quotas: { places?: number | null }[],
}

/** What is missing from the schedule of a slotted variant and the places it gives, each at its field of the variant. */
function slotFindings(
    { eventStart, eventEnd }: EventSetupChecked,
    variant: VariantSetupChecked,
): { path: (string | number)[], message: string }[] {
    const { slots, problem } = slotsOrProblem(variant)
    if (!slots) return [{ path: [problem.field], message: problem.message }]

    const findings: { path: (string | number)[], message: string }[] = []
    const places = placesOf(variant.quotas)
    if (places !== slots.length) {
        findings.push({
            path: ['quotas', 0, 'places'],
            message: `Kvotene har ${places} plasser til sammen, men det er ${slotsInWords(slots.length)}.`,
        })
    }
    // A schedule starts on a whole minute, so an event starting within that minute holds it.
    if (isInstant(eventStart) && isInstant(eventEnd) && !hasNoTime({ eventStart, eventEnd })
        && (slots[0].start < wholeMinute(eventStart) || slots[slots.length - 1].end > eventEnd)) {
        findings.push({ path: ['slotsStart'], message: 'Tidslukene ligger utenfor tiden arrangementet varer.' })
    }
    return findings
}

/** Whether a date is set, which an emptied date field's is not, since it writes a date that is no instant. */
function isInstant(date: Date | null | undefined): date is Date {
    return date !== undefined && !isNoInstant(date)
}
