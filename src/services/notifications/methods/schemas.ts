import { z } from 'zod'

export const notificationMethodParamsFieldSchemas = z.object({
    notificationId: z.number(),
    before: z.date(),
})
