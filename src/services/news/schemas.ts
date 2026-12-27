import { Zpn } from '@/lib/fields/zpn'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const newsDataFieldSchemas = z.object({
    name: z.string().max(25).min(2),
    description: z.string().max(200).min(2).or(z.literal('')),
    endDateTime: Zpn.date({ label: 'Avslutning' }).optional(),
    published: z.boolean(),

    /**
     * Both visibility levels are set as the news article is created: created with an empty admin
     * level it would be administrable by anyone until someone narrowed it. The regular level may
     * stay empty, which means everyone - whereas a requirement with no conditions at all can never
     * be satisfied, and so means no one but those bypassing with a permission.
     */
    visibilityAdminRequirements: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere nyheten'),
    visibilityRegularRequirements: visibilityRequirementsSchema.default([]),
})

export const newsParamsFieldSchemas = z.object({
    id: z.number(),
    newsId: z.number(),
    articleCreatedAt: z.date(),
})
