import { z } from 'zod'

const emptiedOrder = 'Omega har ingen orden 0'

export const revueGroupDataFieldSchemas = z.object({
    name: z.string().trim().min(2, 'Navnet må ha minst 2 tegn').max(30, 'Navnet kan ha maks 30 tegn'),
    committeeId: z.coerce.number().int(),
    order: z.number({ required_error: emptiedOrder }).int().nullable()
        .refine((order): order is number => order !== null, emptiedOrder),
    revueGroupId: z.number().int(),
    /** Groups to put in a revue, each at its order. */
    groupsAtOrders: z.array(z.object({ revueGroupId: z.number(), order: z.number().int() })),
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
    data: {
        create: z.discriminatedUnion('type', [
            revueGroupDataFieldSchemas.pick({ name: true }).extend({ type: z.literal('REVUE_SUB_GROUP') }),
            revueGroupDataFieldSchemas.pick({ name: true, committeeId: true }).extend({ type: z.literal('COMMITTEE') }),
        ]),
    },
    params: {
        create: revueGroupParamsFieldSchemas.pick({ revueId: true }).partial(),
        articleSection: revueGroupParamsFieldSchemas.pick({ revueGroupId: true }),
    },
}
