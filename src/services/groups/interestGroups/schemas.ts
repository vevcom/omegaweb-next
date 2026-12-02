import { z } from 'zod'

export const interestGroupDataFieldSchemas = z.object({
    name: z.string()
        .min(3, 'Navn må ha minst 3 tegn')
        .max(30, 'Navn kan ha maks 30 tegn')
        .trim(),
})

export const interestGroupParamsFieldSchemas = z.object({
    id: z.number(),
    interestGroupId: z.number(),
})
