import { socialLinkMaxLength, socialPlatforms } from './constants'
import { SpecialSocialIcons } from '@/prisma-generated-pn/enums'
import { z } from 'zod'
import type { SocialPlatform } from './types'

export const socialIconsDataFieldSchemas = z.object({
    x: socialLinkTo('x'),
    facebook: socialLinkTo('facebook'),
    instagram: socialLinkTo('instagram'),
    linkedin: socialLinkTo('linkedin'),
    github: socialLinkTo('github'),
} satisfies Record<SocialPlatform, z.ZodTypeAny>)

export const socialIconsParamsFieldSchemas = z.object({
    special: z.nativeEnum(SpecialSocialIcons),
})

/** Gives the address as the browser reads it, which is what was checked, and null for an emptied field. */
function socialLinkTo(platform: SocialPlatform) {
    const { name, hosts } = socialPlatforms[platform]

    return z.string().trim().transform((link, context) => {
        if (link === '') return null
        const url = URL.canParse(link) ? new URL(link) : null
        if (!url || !isPlainHttps(url) || !hosts.some(host => host === url.hostname)) {
            context.addIssue({
                code: z.ZodIssueCode.custom,
                message: `Lenken må gå til ${name} og starte med https://${hosts[0]}/`,
            })
            return z.NEVER
        }
        if (url.href.length > socialLinkMaxLength) {
            context.addIssue({
                code: z.ZodIssueCode.custom,
                message: `Lenken kan ha maks ${socialLinkMaxLength} tegn`,
            })
            return z.NEVER
        }
        return url.href
    }).nullable()
}

function isPlainHttps(url: URL) {
    return url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === ''
}
