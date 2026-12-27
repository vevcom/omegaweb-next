import { Zpn } from '@/lib/fields/zpn'
import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const flairDataFieldSchemas = z.object({
    name: z.string().min(2).max(50),
    color: Zpn.rgbColor(),
    flairIds: z.array(z.number()),
}).merge(imageDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
}))

export const flairParamsFieldSchemas = z.object({
    flairId: z.number(),
    userId: z.number(),
})
