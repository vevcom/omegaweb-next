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

const special = cmsImageParamsFieldSchemas.pick({
    special: true,
})

const cmsImageId = cmsImageParamsFieldSchemas.pick({
    cmsImageId: true,
})

export const cmsImageSchemas = {
    data: {
        create: cmsImageDataFieldSchemas.pick({
            name: true,
            imageId: true,
        }),
    },
    params: {
        createSpecial: special,
        readSpecial: special,
        destroy: cmsImageId,
        readCollectionOfLinkedImage: cmsImageParamsFieldSchemas.pick({ imageId: true }).partial(),
        isSpecial: z.object({
            cmsImageId: cmsImageParamsFieldSchemas.shape.cmsImageId,
            special: z.array(cmsImageParamsFieldSchemas.shape.special),
        }),
    },
}
