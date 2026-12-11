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

const linkId = cmsLinkParamsFieldSchemas.pick({
    linkId: true,
})

const special = cmsLinkParamsFieldSchemas.pick({
    special: true,
})

export const cmsLinkSchemas = {
    data: {
        create: cmsLinkDataFieldSchemas.pick({
            name: true,
            text: true,
            url: true,
        }),
    },
    params: {
        createSpecial: special,
        destroy: linkId,
        readSpecial: special,
        // Takes every special the owning service holds, not one: a link is special if it is any of them.
        isSpecial: z.object({
            linkId: cmsLinkParamsFieldSchemas.shape.linkId,
            special: cmsLinkParamsFieldSchemas.shape.special.array(),
        }),
    },
}
