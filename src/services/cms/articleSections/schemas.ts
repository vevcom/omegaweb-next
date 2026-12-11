import { maxImageSize, minImageSize } from './constants'
import { Position, SectionBackground } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const articleSectionDataFieldSchemas = z.object({
    name: z.string().min(2).max(100).optional(),
    imageSize: z.number().transform(val => {
        if (val < minImageSize) return minImageSize
        if (val > maxImageSize) return maxImageSize
        return val
    }),
    position: z.nativeEnum(Position),
    background: z.nativeEnum(SectionBackground),
    part: z.union([z.literal('cmsLink'), z.literal('cmsImage'), z.literal('cmsParagraph')])
})

export const articleSectionParamsFieldSchemas = z.object({
    articleSectionId: z.number(),
    articleSectionName: z.string(),
})

/** An article section is addressed by its id or by its name. */
export const articleSectionAddressSchema = z.union([
    z.object({
        articleSectionId: articleSectionParamsFieldSchemas.shape.articleSectionId,
        articleSectionName: z.undefined().optional()
    }),
    z.object({
        articleSectionId: z.undefined().optional(),
        articleSectionName: articleSectionParamsFieldSchemas.shape.articleSectionName
    })
])

const part = articleSectionDataFieldSchemas.pick({
    part: true
})

export const articleSectionSchemas = {
    data: {
        create: articleSectionDataFieldSchemas.pick({
            name: true,
        }),
        removePart: part,
    },
    params: {
        destroy: articleSectionAddressSchema,
        removePart: articleSectionAddressSchema,
    },
}
