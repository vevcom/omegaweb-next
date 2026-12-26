import { z } from 'zod'

export const stripeCustomerParamsFieldSchemas = z.object({
    userId: z.number(),
    paymentMethodId: z.string(),
})
