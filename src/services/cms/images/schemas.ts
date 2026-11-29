import { SpecialCmsImage } from '@/prisma-generated-pn-types'
import { z } from 'zod'

const dataFieldSchemas = z.object({
    name: z.string().max(200, 'Maks lengde er 200 tegn.').optional(),
    imageId: z.number().optional(),
})

const paramsFieldSchemas = z.object({
    cmsImageId: z.number(),
    special: z.nativeEnum(SpecialCmsImage),
    imageId: z.number(),
})

const special = paramsFieldSchemas.pick({
    special: true,
})

const cmsImageId = paramsFieldSchemas.pick({
    cmsImageId: true,
})

export const cmsImageSchemas = {
    data: {
        create: dataFieldSchemas.pick({
            name: true,
            imageId: true,
        }),
        update: dataFieldSchemas.pick({
            name: true,
            imageId: true,
        }).partial(),
    },
    params: {
        createSpecial: special,
        readSpecial: special,
        update: cmsImageId,
        destroy: cmsImageId,
        readCollectionOfLinkedImage: paramsFieldSchemas.pick({ imageId: true }).partial(),
        isSpecial: z.object({
            cmsImageId: paramsFieldSchemas.shape.cmsImageId,
            special: z.array(paramsFieldSchemas.shape.special),
        }),
    },
}
