import { dateLessThan, dateLessThanOrEqualTo } from '@/lib/dates/comparison'
import { PaymentProvider } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const cabinBookingDataFieldSchemas = z.object({
    start: z.date(),
    end: z.date(),
    tenantNotes: z.string().optional(),
    numberOfMembers: z.number().int().min(0),
    numberOfNonMembers: z.number().int().min(0),
    firstname: z.string().min(2),
    lastname: z.string().min(2),
    email: z.string().email(),
    mobile: z.string().regex(/^\+?\d{4,20}$/, { message: 'Skriv kun tall, uten mellomrom.' }),
    acceptedTerms: z.boolean(),
    ledgerAccountId: z.number().int(),
})

export const cabinBookingParamsFieldSchemas = z.object({
    id: z.number(),
    userId: z.number(),
    bookingId: z.number(),
    // Booking secrets are 48 hex characters. The cap keeps an oversized one from costing memory and time
    // in the comparison, which walks the longer of the two.
    secret: z.string().min(1).max(128),
    bookingProducts: z.array(z.object({
        cabinProductId: z.number(),
        quantity: z.number().int().min(1),
    })),
    provider: z.nativeEnum(PaymentProvider).optional(),
    amountFromBalance: z.coerce.number().nonnegative().default(0),
    manualFees: z.coerce.number().nonnegative().default(0),
    description: z.string().optional(),
    paidById: z.number().optional(),
})

export const startsBeforeEndAndNotInThePast = (data: { start: Date, end: Date }) =>
    dateLessThan(data.start, data.end) && dateLessThanOrEqualTo(new Date(), data.start)
export const datesMessage = 'Startdatoen må være før sluttdatoen, og kan ikke være i fortiden.'

const bookingAccess = cabinBookingParamsFieldSchemas.pick({
    bookingId: true,
    secret: true,
})

export const cabinBookingSchemas = {
    params: {
        createPayment: cabinBookingParamsFieldSchemas.pick({
            bookingId: true,
            paidById: true,
            secret: true,
            provider: true,
            amountFromBalance: true,
            manualFees: true,
            description: true,
        }),
        releaseReservation: bookingAccess,
    },
}
