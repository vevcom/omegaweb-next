import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { CompanySponsorTier } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const companyDataFieldSchemas = z.object({
    name: z.string().trim().min(
        2, 'Navnet må være minst 2 tegn langt'
    ).max(
        100, 'Navnet kan maks være 100 tegn langt'
    ),
    description: z.string().trim().max(
        200, 'Beskrivelsen kan maks være 200 tegn lang'
    ),
    website: z.union([
        z.literal('').transform(() => null),
        z.string().trim()
            .url('Nettsiden må være en full URL, f.eks. https://omega.ntnu.no')
            .refine(
                website => ['http:', 'https:', null].includes(protocolOf(website)),
                'Nettsiden må starte med http:// eller https://'
            ),
    ]).nullable(),
    sponsorTier: z.nativeEnum(CompanySponsorTier, {
        errorMap: () => ({ message: 'Velg en gyldig samarbeidsgrad' }),
    }),
    imageFile: imageDataFieldSchemas.shape.imageFile,
})

export const companyParamsFieldSchemas = z.object({
    id: z.number(),
    companyId: z.number(),
    name: z.string().max(100, 'Kan være høyst 100 tegn').optional(),
    sponsorTier: z.nativeEnum(CompanySponsorTier),
})

/** Null for what is no url, which the url check before it has refused already. */
function protocolOf(website: string) {
    try {
        return new URL(website).protocol
    } catch {
        return null
    }
}
