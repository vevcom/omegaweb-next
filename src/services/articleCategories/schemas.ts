import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

/**
 * Both visibility levels are set as the category is created: created with an empty admin level it
 * would be administrable by anyone until someone narrowed it. The regular level may stay empty,
 * which means everyone - whereas a requirement with no conditions at all can never be satisfied,
 * and so means no one but those bypassing with ARTICLE_CATEGORY_ADMIN.
 */
export const articleCategoryDataFieldSchemas = z.object({
    name: z.string().trim().min(2, 'Minimum lengde er 2.').max(18, 'Maks lengde er 18.'),
    description: z.string().max(70, 'Maks lengde er 70.'),
    visibilityAdminRequirements: visibilityRequirementsSchema.min(
        1,
        'Du må velge hvem som kan redigere artiklene i kategorien',
    ),
    visibilityRegularRequirements: visibilityRequirementsSchema.default([]),
})

export const articleCategoryParamsFieldSchemas = z.object({
    id: z.number(),
    articleCategoryId: z.number(),
    articleId: z.number(),
    name: z.string(),
    articleCategoryName: z.string(),
})
