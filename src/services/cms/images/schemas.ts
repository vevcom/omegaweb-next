import { SpecialCmsImage } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const cmsImageDataFieldSchemas = z.object({
    name: z.string().max(200, 'Maks lengde er 200 tegn.').optional(),
    imageId: z.number().optional(),
})

export const cmsImageParamsFieldSchemas = z.object({
    cmsImageId: z.number(),
    special: z.nativeEnum(SpecialCmsImage),
    imageId: z.number(),
})

// Takes every special the owning service holds, not one: a cms image is special if it is any of them.
export const cmsImageInternalParamsFieldSchemas = cmsImageParamsFieldSchemas.extend({
    special: z.array(cmsImageParamsFieldSchemas.shape.special),
})
