import { z } from 'zod'

export const revueGroupDataFieldSchemas = z.object({
    name: z.string().trim().min(2, 'Navnet må ha minst 2 tegn').max(30, 'Navnet kan ha maks 30 tegn'),
    committeeId: z.coerce.number().int(),
    order: z.coerce.number().int(),
    revueGroupId: z.coerce.number().int(),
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
        addToRevue: revueGroupDataFieldSchemas.pick({ revueGroupId: true, order: true }),
    },
    params: {
        create: revueGroupParamsFieldSchemas.pick({ revueId: true }).partial(),
        addToRevue: revueGroupParamsFieldSchemas.pick({ revueId: true }),
        removeFromRevue: revueGroupParamsFieldSchemas.pick({ revueId: true, revueGroupId: true }),
        read: revueGroupParamsFieldSchemas.pick({ name: true }),
        readManyInRevue: revueGroupParamsFieldSchemas.pick({ revueId: true }),
        readInRevue: revueGroupParamsFieldSchemas.pick({ year: true, name: true }),
        articleSection: revueGroupParamsFieldSchemas.pick({ revueGroupId: true }),
        readManyOfUser: revueGroupParamsFieldSchemas.pick({ userId: true }),
        readMemberProfilesInRevue: revueGroupParamsFieldSchemas.pick({ year: true, name: true }),
        readMembersAtOrder: revueGroupParamsFieldSchemas.pick({ revueGroupId: true, order: true }),
    },
}
