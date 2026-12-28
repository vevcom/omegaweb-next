import '@ow-server-only'
import { noSocialLinks } from './constants'
import { socialIconsInternalContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import type { SocialLinks, SocialPlatform } from './types'

const linksSelection = {
    x: true,
    facebook: true,
    instagram: true,
    linkedin: true,
    github: true,
} as const satisfies Record<SocialPlatform, true>

export const socialIconsOperations = {
    internal: {
        readSpecial: defineSubOperation(socialIconsInternalContract.readSpecial, {
            read: true,
            shared: true,
            operation: async ({ prisma, params: { special } }): Promise<SocialLinks> => (
                await prisma.socialIcons.findUnique({ where: { special }, select: linksSelection }) ?? noSocialLinks
            ),
        }),
    },
} as const
