import { MAX_SEATS_PER_TABLE, MAX_TABLES, MAX_WISHES } from './constants'
import { z } from 'zod'

export const eventSeatingDataFieldSchemas = z.object({
    wishesEnd: z.date({ required_error: 'Frist for ønsker må fylles ut' }),
    wishes: z.array(z.number().int()).max(MAX_WISHES, `Du kan ønske deg maks ${MAX_WISHES} personer`),
    plan: z.object({
        seats: z.array(z.number().int().min(1).max(MAX_SEATS_PER_TABLE)).min(1).max(MAX_TABLES),
        placements: z.array(z.object({
            registrationId: z.number().int(),
            table: z.number().int().min(0),
            seat: z.number().int().min(0),
            locked: z.boolean(),
        })),
    }),
    published: z.boolean(),
    version: z.number().int().min(0),
})

export const eventSeatingParamsFieldSchemas = z.object({
    id: z.number().int(),
    userId: z.number().int(),
    registrationId: z.number().int(),
})

export const eventSeatingSchemas = {
    params: {
        handOver: eventSeatingParamsFieldSchemas.pick({ registrationId: true }),
    },
}
