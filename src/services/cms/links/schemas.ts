import { SpecialCmsLink } from '@/prisma-generated-pn-types'
import { isSafeLink, safeLinkMessage } from '@/lib/fields/safeLink'
import { z } from 'zod'

export const cmsLinkDataFieldSchemas = z.object({
    name: z.string().optional(),
    text: z.string().min(1, 'Lenketeksten kan ikke være tom').max(30, 'Maks lengde er 30 tegn'),
    url: z.string().trim().refine(url => !url || isSafeLink(url), safeLinkMessage),
})

export const cmsLinkParamsFieldSchemas = z.object({
    linkId: z.number(),
    special: z.nativeEnum(SpecialCmsLink),
})

// Takes every special the owning service holds, not one: a link is special if it is any of them.
export const cmsLinkInternalParamsFieldSchemas = cmsLinkParamsFieldSchemas.extend({
    special: cmsLinkParamsFieldSchemas.shape.special.array(),
})
