import { MAX_SEATS_PER_TABLE, MAX_TABLES, MAX_WISHES } from './constants'
import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { z } from 'zod'

export const eventSeatingDataFieldSchemas = z.object({
    wishesEnd: z.date({ required_error: issueMessage(texts.deadlineRequired) }),
    wishes: z.array(z.number().int()).max(MAX_WISHES, issueMessage(texts.tooManyWishes(MAX_WISHES))),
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
