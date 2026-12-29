import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const eventQuotaDataFieldSchemas = z.object({
    name: z.string().trim().min(1, issueMessage(texts.nameMissing)).max(50, issueMessage(texts.nameTooLong)),
    places: z.number({ invalid_type_error: issueMessage(texts.placesNotNumber) })
        .int(issueMessage(texts.placesNotWhole))
        .min(0, issueMessage(texts.placesNegative)),
    // No requirements means everyone may register through the quota.
    visibilityRequirements: visibilityRequirementsSchema.default([]),
    quotaIds: z.array(z.number().int()),
})

export const eventQuotaParamsFieldSchemas = z.object({
    id: z.number(),
    variantId: z.number(),
})

// A quota as a save of the whole variant gives it, as the values of a declared form. One without an id is new.
const quotaSetup = eventQuotaDataFieldSchemas.pick({ name: true, visibilityRequirements: true }).extend({
    id: z.number().int().optional(),
    places: eventQuotaDataFieldSchemas.shape.places
        .nullish()
        .refine((places): places is number => typeof places === 'number', issueMessage(texts.placesMissing)),
})

/** The fields and the quotas of a variant as a save of the whole variant gives them, which `saveSetup` takes. */
export const eventQuotaInternalDataFieldSchemas = eventQuotaDataFieldSchemas.extend({
    quotas: z.array(quotaSetup),
})
