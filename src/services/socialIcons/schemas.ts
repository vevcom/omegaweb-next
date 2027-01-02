import { forEachSocialPlatform, writtenSocialInputMaxLength } from './constants'
import { socialIconsLib } from './lib'
import { SpecialSocialIcons } from '@/prisma-generated-pn/enums'
import { z } from 'zod'
import type { SocialPlatformConfig } from './constants'

export const socialIconsDataFieldSchemas = z.object(forEachSocialPlatform(socialInputSchema))

export const socialIconsParamsFieldSchemas = z.object({
    special: z.nativeEnum(SpecialSocialIcons),
})

/** Gives the input, also out of the address of the page, and null for an emptied field. */
function socialInputSchema(platform: SocialPlatformConfig) {
    return z.string().trim().transform((written, context) => {
        if (written === '') return null
        const input = written.length > writtenSocialInputMaxLength ? null : socialIconsLib.readInput(platform, written)
        if (input === null) {
            context.addIssue({
                code: z.ZodIssueCode.custom,
                message: `Skriv for eksempel ${platform.example}, eller lim inn adressen til siden på ${platform.name}`,
            })
            return z.NEVER
        }
        return input
    }).nullable()
}
