import { standardLicenseNames } from './constants'
import { Zpn } from '@/lib/fields/zpn'
import { isSafeLink, safeLinkMessage } from '@/lib/fields/safeLink'
import { z } from 'zod'

export const licenseDataFieldSchemas = z.object({
    name: z.string().trim().min(
        5, 'Navn må være minst 5 tegn langt'
    ).max(
        50, 'Navn kan maks være 50 tegn langt'
    ),
    link: z.string().trim().min(
        1, 'Lenken kan ikke være tom'
    ).refine(isSafeLink, safeLinkMessage),
})

export const licenseParamsFieldSchemas = z.object({
    id: Zpn.id(),
    standardLicenseName: z.enum(standardLicenseNames),
})
