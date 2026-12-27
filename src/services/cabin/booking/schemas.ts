import { dateLessThan, dateLessThanOrEqualTo } from '@/lib/dates/comparison'
import { osloDay } from '@/lib/dates/oslo'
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
    provider: z.nativeEnum(PaymentProvider).optional(),
    manualFees: z.number().nonnegative().default(0),
    description: z.string().optional(),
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
    amountFromBalance: z.number().nonnegative().default(0),
    paidById: z.number().optional(),
})

export const startsBeforeEndAndNotInThePast = (data: { start: Date, end: Date }) =>
    dateLessThan(data.start, data.end) && dateLessThanOrEqualTo(osloDay(new Date()), data.start)
export const datesMessage = 'Startdatoen må være før sluttdatoen, og kan ikke være i fortiden.'
