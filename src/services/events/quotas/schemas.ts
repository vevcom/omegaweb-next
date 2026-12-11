import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const eventQuotaDataFieldSchemas = z.object({
    name: z.string().trim().min(1, 'Kvoten må ha et navn').max(50, 'Navnet kan ha maks 50 tegn'),
    places: z.number({ invalid_type_error: 'Antall plasser må være et tall' })
        .int('Antall plasser må være et helt tall')
        .min(0, 'Antall plasser kan ikke være negativt'),
    // No requirements means everyone may register through the quota.
    visibilityRequirements: visibilityRequirementsSchema.default([]),
    quotaIds: z.array(z.number().int()),
})

export const eventQuotaParamsFieldSchemas = z.object({
    id: z.number(),
    variantId: z.number(),
})

// A quota as a save of the whole variant gives it, as the values of a declared form. One without an id is new.
const quotaSetup = eventQuotaDataFieldSchemas.pick({ name: true }).extend({
    id: z.number().int().optional(),
    places: z.number({ invalid_type_error: 'Antall plasser må være et tall' })
        .int('Antall plasser må være et helt tall')
        .min(0, 'Antall plasser kan ikke være negativt')
        .nullish()
        .refine((places): places is number => typeof places === 'number', 'Antall plasser må fylles ut'),
    visibilityRequirements: visibilityRequirementsSchema.default([]),
})

/** The fields and the quotas of a variant as a save of the whole variant gives them, which `saveSetup` takes. */
export const eventQuotaInternalDataFieldSchemas = eventQuotaDataFieldSchemas.extend({
    quotas: z.array(quotaSetup),
})
