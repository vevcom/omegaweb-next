import { z } from 'zod'

export const eventDeregistrationDataFieldSchemas = z.object({
    reason: z.string().trim().max(200, 'Grunnen kan ha maks 200 tegn'),
})

export const eventDeregistrationParamsFieldSchemas = z.object({
    registrationId: z.number(),
    eventId: z.number(),
    requestId: z.number(),
    decidedById: z.number(),
})
