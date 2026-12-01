import { mailOwnerRequirements, mailParamsFieldSchemas } from '@/services/mail/schemas'
import { z } from 'zod'

export const mailingListDataFieldSchemas = z.object({
    name: z.string().min(2).max(50),
    description: z.string().max(200),
    ownerRequirements: mailOwnerRequirements,
})

export const mailingListParamsFieldSchemas = z.object({
    id: z.coerce.number().min(1),
    markOwnedByUserId: mailParamsFieldSchemas.shape.markOwnedByUserId,
})
