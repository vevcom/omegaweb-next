import { z } from 'zod'

export const paymentParamsFieldSchemas = z.object({
    paymentId: z.number(),
    funds: z.number(),
    descriptionLong: z.string().optional(),
    descriptionShort: z.string().optional(),
    manualFees: z.number().optional(),
    bankAccountNumber: z.string().optional(),
    // The user paying, at the checkout, whose Stripe customer the payment is made as. None for a visitor.
    paidById: z.number().optional(),
})
