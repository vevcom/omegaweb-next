import { isSafeLink, safeLinkMessage } from '@/lib/fields/safeLink'
import { declaredImageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const promoDataFieldSchemas = z.object({
    title: z.string().min(2, 'Minimum lengde er 2 tegn').max(80, 'Maks lengde er 80 tegn'),
    text: z.string().min(2, 'Minimum lengde er 2 tegn').max(300, 'Maks lengde er 300 tegn'),
    link: z.string().min(1, 'Lenken kan ikke være tom').refine(isSafeLink, safeLinkMessage),
    startDate: promoDate('Fra dato'),
    endDate: promoDate('Til dato'),
}).merge(declaredImageDataFieldSchemas.pick({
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

function promoDate(label: string) {
    return z.date({ errorMap: () => ({ message: `${label} er ugyldig` }) })
}
