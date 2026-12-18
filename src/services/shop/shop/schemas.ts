import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const shopDataFieldSchemas = z.object({
    name: z.string().min(3),
    description: z.string(),
    ledgerAccountId: z.number().int(),
    // Both levels are set as the shop is created: created with an empty admin level it would be
    // administrable by anyone until someone narrowed it. The regular level may stay empty, which
    // means everyone - whereas a requirement with no conditions can never be satisfied, and so
    // means no one but those bypassing with SHOP_ADMIN.
    visibilityAdminRequirements: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere butikken'),
    visibilityRegularRequirements: visibilityRequirementsSchema.default([]),
})

export const shopParamsFieldSchemas = z.object({
    shopId: z.number(),
    productId: z.number(),
})
