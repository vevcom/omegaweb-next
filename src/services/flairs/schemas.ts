import { Zpn } from '@/lib/fields/zpn'
import { declaredImageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const flairDataFieldSchemas = z.object({
    name: z.string().min(2, 'Minimum lengde er 2 tegn').max(50, 'Maks lengde er 50 tegn'),
    color: Zpn.rgbColor(),
    flairIds: z.array(z.number()),
}).merge(declaredImageDataFieldSchemas.pick({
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
