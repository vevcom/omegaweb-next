import { eventQuotaSchemas } from '@/services/events/quotas/schemas'
import { Zpn } from '@/lib/fields/zpn'
import { convertAmount } from '@/lib/currency/convert'
import { z } from 'zod'

const dataFieldSchemas = z.object({
    name: z.string().trim().min(1, 'Varianten må ha et navn').max(50, 'Navnet kan ha maks 50 tegn'),
    registrationStart: Zpn.date({ label: 'Påmeldingsstart' }),
    description: z.string().trim().max(120, 'Maks 120 tegn').nullish()
        .transform(value => value || null),
    registrationEnd: Zpn.date({ label: 'Påmeldingsslutt' }),
    takesPayment: Zpn.checkboxOrBoolean({ label: 'Tar betaling' }).default(false),
    price: z.coerce.number({ invalid_type_error: 'Prisen må være et tall' })
        .min(0, 'Prisen kan ikke være negativ')
        .transform(val => convertAmount(val))
        .optional(),
    paymentStart: Zpn.date({ label: 'Betalingsstart' }).optional(),
    paymentEnd: Zpn.date({ label: 'Betalingsslutt' }).optional(),
    requeueUnpaidRegistrations: Zpn.checkboxOrBoolean({ label: 'Flytt ubetalte bakerst på ventelisten' }).default(false),
})

/**
 * The fields as an authorized operation has parsed them. The sub-operations parse what they are
 * given once more, so they take these: parsing them again changes nothing. The price is in øre,
 * as it is stored, and must not be converted from kroner twice.
 */
const parsedFieldSchemas = dataFieldSchemas.extend({
    price: z.number().int().min(0).optional(),
    variantIds: z.array(z.number().int()),
})

const paramsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number(),
})

const variantFields = {
    name: true,
    description: true,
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
    quotas: eventQuotaSchemas.data.saveSetup.shape.quotas,
}

// Missing, not a date and a date that is no instant, which an emptied required date field writes, are told alike.
const setupDate = (label: string) => z.date({ errorMap: () => ({ message: `${label} er ugyldig` }) })

const variantId = paramsFieldSchemas.pick({
    id: true,
})

const eventId = paramsFieldSchemas.pick({
    eventId: true,
})

/**
 * The variants of an event with their quotas as the values of its form, the price in kroner. One that
 * takes payment is given a price, since an emptied price is no number, which the save would take as no
 * change. One that takes no payment is saved without a price or a payment period whatever it is given,
 * so what the form holds for them while payment is off is not taken for a change. So its payment
 * fields are checked only for a variant that takes payment.
 */
export const eventVariantSetupFormSchema = z.array(dataFieldSchemas.pick(variantFields).extend({
    ...variantSetup,
    registrationStart: setupDate('Påmeldingsstart'),
    registrationEnd: setupDate('Påmeldingsslutt'),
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

export const eventVariantSchemas = {
    data: {
        create: parsedFieldSchemas.pick(variantFields),
        update: parsedFieldSchemas.pick(variantFields).partial(),
        reorder: parsedFieldSchemas.pick({
            variantIds: true,
        }),
        saveSetup: z.object({
            variants: z.array(parsedFieldSchemas.pick(variantFields).extend(variantSetup)),
        }),
    },
    params: {
        readMany: eventId,
        create: eventId,
        update: variantId,
        destroy: variantId,
        reorder: eventId,
        saveSetup: eventId,
    },
}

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
