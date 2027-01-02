import { z } from 'zod'

export const paymentParamsFieldSchemas = z.object({
    paymentId: z.number(),
    funds: z.number(),
    descriptionLong: z.string().optional(),
    // Stripe refuses a longer text for the bank statement. It stands after the account's own name, and where the two
    // are longer than 22 characters together, Stripe cuts the end off.
    descriptionShort: z.string().max(22).optional(),
    manualFees: z.number().optional(),
    bankAccountNumber: z.string().optional(),
    // The user paying, at the checkout, whose Stripe customer the payment is made as. None for a visitor.
    paidById: z.number().optional(),
})
