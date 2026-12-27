import { z } from 'zod'

export const interestGroupDataFieldSchemas = z.object({
    name: z.string()
        .trim()
        .min(3, 'Navn må ha minst 3 tegn')
        .max(30, 'Navn kan ha maks 30 tegn'),
})

export const interestGroupParamsFieldSchemas = z.object({
    id: z.number(),
    interestGroupId: z.number(),
})
