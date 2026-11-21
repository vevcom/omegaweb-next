import { eventQuotaInternalDataFieldSchemas } from '@/services/events/quotas/schemas'
import { EventRegistrationType } from '@/prisma-generated-pn-types'
import { convertAmount } from '@/lib/currency/convert'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const eventVariantDataFieldSchemas = z.object({
    name: z.string().trim().min(1, 'Varianten må ha et navn').max(50, 'Navnet kan ha maks 50 tegn'),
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

// A variant with its quotas as a save of the whole event gives it. One without an id is new.
const variantSetup = {
    id: z.number().int().optional(),
    quotas: eventQuotaInternalDataFieldSchemas.shape.quotas,
}

/**
 * What the sub-operations take: the fields, the price in øre as it is stored, the order of the variants,
 * and the variants with their quotas as a save of the whole event gives them.
 */
export const eventVariantInternalDataFieldSchemas = eventVariantDataFieldSchemas.extend({
    variantIds: z.array(z.number().int()),
    variants: z.array(eventVariantDataFieldSchemas.pick(eventVariantFields).extend(variantSetup)),
})

/**
 * The variants of an event with their quotas as the values of its form, the price in kroner. One that
 * takes payment is given a price, since an emptied price is no number, which the save would take as no
 * change. One that takes no payment is saved without a price or a payment period whatever it is given,
 * so what the form holds for them while payment is off is not taken for a change. So its payment
 * fields are checked only for a variant that takes payment.
 */
export const eventVariantSetupFormSchema = z.array(eventVariantDataFieldSchemas.pick(eventVariantFields).extend({
    ...variantSetup,
    registrationStart: Zpn.date({ label: 'Påmeldingsstart' }),
    registrationEnd: Zpn.date({ label: 'Påmeldingsslutt' }),
    takesPayment: z.boolean().default(false),
    price: z.number({ invalid_type_error: 'Prisen må være et tall' }).nullish(),
    paymentStart: anyDate('Betalingsstart'),
    paymentEnd: anyDate('Betalingsslutt'),
    requeueUnpaidRegistrations: z.boolean().default(false),
}).superRefine((variant, context) => {
    if (!variant.takesPayment) return
    const refuse = (key: 'price' | 'paymentStart' | 'paymentEnd', message: string) => context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message,
    })
    if (typeof variant.price !== 'number') refuse('price', 'En variant som tar betaling må ha en pris')
    else if (variant.price < 0) refuse('price', 'Prisen kan ikke være negativ')
    if (isNoInstant(variant.paymentStart)) refuse('paymentStart', 'Betalingsstart er ugyldig')
    if (isNoInstant(variant.paymentEnd)) refuse('paymentEnd', 'Betalingsslutt er ugyldig')
}).transform(variant => (variant.takesPayment ? {
    ...variant,
    price: typeof variant.price === 'number' ? convertAmount(variant.price) : undefined,
    paymentStart: variant.paymentStart ?? undefined,
    paymentEnd: variant.paymentEnd ?? undefined,
} : {
    ...variant,
    price: undefined,
    paymentStart: undefined,
    paymentEnd: undefined,
    requeueUnpaidRegistrations: false,
})))

/**
 * A date that may be no instant, such as an emptied date field writes, for a field checked only when
 * it is used. Such a date has no JSON, so an action is sent null for it.
 */
function anyDate(label: string) {
    return z.custom<Date>(value => value instanceof Date, { message: `${label} er ugyldig` }).nullish()
}

export function isNoInstant(date: Date | null | undefined) {
    return date === null || (date !== undefined && Number.isNaN(date.getTime()))
}
