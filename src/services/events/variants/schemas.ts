import { texts } from './texts'
import { eventQuotaInternalDataFieldSchemas } from '@/services/events/quotas/schemas'
import { eventSlotDataFieldSchemas, slotPlacingSetupSchema } from '@/services/events/slots/schemas'
import { slotsOrProblem } from '@/services/events/slots/schedule'
import { EventRegistrationType } from '@/prisma-generated-pn-types'
import { convertAmount } from '@/lib/currency/convert'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'
import type { LanguageText } from '@/lib/languages'
import type { SlotScheduleSetup } from '@/services/events/slots/types'

const eventVariantDataFieldSchemas = z.object({
    name: z.string().trim().min(1, issueMessage(texts.nameMissing)).max(50, issueMessage(texts.nameTooLong)),
    registrationStart: z.date(),
    description: z.string().trim().max(120, 'Maks 120 tegn').nullish()
        .transform(value => value || null),
    // Left out, a saved variant keeps its type and a new one is a list.
    registrationType: z.nativeEnum(EventRegistrationType).optional(),
    registrationEnd: z.date(),
    takesPayment: z.boolean().default(false),
    price: z.number().int().min(0).optional(),
    paymentStart: z.date().optional(),
    paymentEnd: z.date().optional(),
    requeueUnpaidRegistrations: z.boolean().default(false),
})

export const eventVariantParamsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number(),
})

export const eventVariantFields = {
    name: true,
    description: true,
    registrationType: true,
    registrationStart: true,
    registrationEnd: true,
    takesPayment: true,
    price: true,
    paymentStart: true,
    paymentEnd: true,
    requeueUnpaidRegistrations: true,
} as const

const minutes = z.number({ invalid_type_error: issueMessage(texts.minutesNotNumber) }).nullish()

// A variant with its quotas as a save of the whole event gives it. One without an id is new.
const variantSetup = {
    id: z.number().int().optional(),
    quotas: eventQuotaInternalDataFieldSchemas.shape.quotas,
}

/**
 * What the sub-operations take: the fields, the price in øre as it is stored, the order of the variants,
 * and the variants with their quotas and schedules as a save of the whole event gives them, with
 * where those who hold a slot go when a schedule gives other slots.
 */
export const eventVariantInternalDataFieldSchemas = eventVariantDataFieldSchemas.extend({
    variantIds: z.array(z.number().int()),
    variants: z.array(eventVariantDataFieldSchemas.pick(eventVariantFields).extend({
        ...variantSetup,
        slotSchedule: eventSlotDataFieldSchemas.shape.schedule.default(null),
        slotPlacing: eventSlotDataFieldSchemas.shape.placing,
    })),
})

/**
 * The variants of an event with their quotas as the values of its form, the price in kroner. One that
 * takes payment is given a price, since an emptied price is no number, which the save would take as no
 * change. One that takes no payment is saved without a price or a payment period whatever it is given,
 * so what the form holds for them while payment is off is not taken for a change. So its payment
 * fields are checked only for a variant that takes payment. So it is with the schedule, which the form
 * holds as fields of the variant: those of a list are not checked, and it is saved without one.
 */
export const eventVariantSetupFormSchema = z.array(eventVariantDataFieldSchemas.pick(eventVariantFields).extend({
    ...variantSetup,
    registrationStart: Zpn.date({ label: 'Påmeldingsstart' }),
    registrationEnd: Zpn.date({ label: 'Påmeldingsslutt' }),
    takesPayment: z.boolean().default(false),
    price: z.number({ invalid_type_error: issueMessage(texts.priceNotNumber) }).nullish(),
    paymentStart: anyDate(texts.paymentStartInvalid),
    paymentEnd: anyDate(texts.paymentEndInvalid),
    requeueUnpaidRegistrations: z.boolean().default(false),
    slotsStart: anyDate(texts.slotsStartInvalid),
    slotsStartFollows: z.boolean().optional(),
    slotMinutes: minutes,
    breakMinutes: minutes,
    totalMinutes: minutes,
    longBreaks: z.boolean().default(false),
    longBreakEveryMinutes: minutes,
    longBreakMinutes: minutes,
    slotPlacing: slotPlacingSetupSchema.nullish(),
}).superRefine((variant, context) => {
    const refuse = (
        key: 'price' | 'paymentStart' | 'paymentEnd' | keyof SlotScheduleSetup,
        message: LanguageText,
    ) => context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message: issueMessage(message),
    })
    const { problem } = variant.registrationType === 'SLOTTED' ? slotsOrProblem(variant) : { problem: null }
    if (problem) refuse(problem.field, problem.message)
    if (!variant.takesPayment) return
    if (typeof variant.price !== 'number') refuse('price', texts.priceMissing)
    else if (variant.price < 0) refuse('price', texts.priceNegative)
    if (isNoInstant(variant.paymentStart)) refuse('paymentStart', texts.paymentStartInvalid)
    if (isNoInstant(variant.paymentEnd)) refuse('paymentEnd', texts.paymentEndInvalid)
}).transform(variant => ({
    ...variant,
    slotSchedule: variant.registrationType === 'SLOTTED' ? slotsOrProblem(variant).schedule : null,
    slotPlacing: variant.registrationType === 'SLOTTED' ? variant.slotPlacing?.placing ?? null : null,
    ...(variant.takesPayment ? {
        price: typeof variant.price === 'number' ? convertAmount(variant.price) : undefined,
        paymentStart: variant.paymentStart ?? undefined,
        paymentEnd: variant.paymentEnd ?? undefined,
    } : {
        price: undefined,
        paymentStart: undefined,
        paymentEnd: undefined,
        requeueUnpaidRegistrations: false,
    }),
})))

/**
 * A date that may be no instant, such as an emptied date field writes, for a field checked only when
 * it is used. Such a date has no JSON, so an action is sent null for it.
 */
function anyDate(message: LanguageText) {
    return z.custom<Date>(value => value instanceof Date, { message: issueMessage(message) }).nullish()
}

export function isNoInstant(date: Date | null | undefined) {
    return date === null || (date !== undefined && Number.isNaN(date.getTime()))
}
