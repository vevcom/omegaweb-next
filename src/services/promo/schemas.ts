import { isSafeLink, safeLinkMessage } from '@/lib/fields/safeLink'
import { Zpn } from '@/lib/fields/zpn'
import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const promoDataFieldSchemas = z.object({
    title: z.string().min(2).max(80),
    text: z.string().min(2).max(300),
    link: z.string().min(1, 'Lenken kan ikke være tom').refine(isSafeLink, safeLinkMessage),
    startDate: Zpn.date({ label: 'Fra dato' }),
    endDate: Zpn.date({ label: 'Til dato' }),
}).merge(imageDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
}))

export const promoParamsFieldSchemas = z.object({
    promoId: z.number(),
})

export const dateOrderRefiner = (data: { startDate?: Date, endDate?: Date }) =>
    !data.startDate || !data.endDate || data.startDate <= data.endDate

export const dateOrderMessage = 'Til-datoen kan ikke være før fra-datoen'
