import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const dynamicImageDataFieldSchemas = z.object({
    collectionName: imageDataFieldSchemas.shape.collectionName,
    collectionDescription: imageDataFieldSchemas.shape.collectionDescription,
    visibilityAdminRequirements: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere albumet'),
})

export const dynamicImageParamsFieldSchemas = z.object({
    collectionId: z.number(),
    createdAt: z.date(),
    name: z.string(),
    showOnlyCollectionsSessionAdministrates: z.boolean(),
})
