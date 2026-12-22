import { mailParamsFieldSchemas } from '@/services/mail/schemas'
import { z } from 'zod'

export const mailTraversalParamsFieldSchemas = z.object({
    id: z.number().min(1),
    markOwnedByUserId: mailParamsFieldSchemas.shape.markOwnedByUserId,
})
