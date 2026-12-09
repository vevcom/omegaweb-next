import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const dynamicImageDataFieldSchemas = z.object({
    collectionName: imageDataFieldSchemas.shape.collectionName,
    collectionDescription: imageDataFieldSchemas.shape.collectionDescription,
    visibilityAdminRequirements: Zpn.json({
        label: 'Hvem kan administrere',
        schema: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere albumet'),
    }),
})

export const dynamicImageParamsFieldSchemas = z.object({
    collectionId: z.number(),
    id: z.number(),
    showOnlyCollectionsSessionAdministrates: z.boolean(),
})
