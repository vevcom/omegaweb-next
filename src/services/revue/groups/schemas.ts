import { z } from 'zod'

const emptiedOrder = 'Omega har ingen orden 0'

const order = z.number({ required_error: emptiedOrder }).int().nullable()
    .refine((value): value is number => value !== null, emptiedOrder)

export const revueGroupDataFieldSchemas = z.object({
    name: z.string().trim().min(2, 'Navnet må ha minst 2 tegn').max(30, 'Navnet kan ha maks 30 tegn'),
    committeeId: z.number().int(),
    order,
    revueGroupId: z.number().int(),
    /** Groups to put in a revue, each at its order. */
    groupsAtOrders: z.array(z.object({ revueGroupId: z.number(), order })),
})

export const revueGroupParamsFieldSchemas = z.object({
    revueGroupId: z.number(),
    revueId: z.number(),
    year: z.number(),
    name: z.string(),
    userId: z.number(),
    order: z.number().int(),
})

export const revueGroupSchemas = {
    params: {
        articleSection: revueGroupParamsFieldSchemas.pick({ revueGroupId: true }),
    },
}
