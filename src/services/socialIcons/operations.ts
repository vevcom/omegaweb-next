import '@ow-server-only'
import { socialInputsSelection } from './constants'
import { socialIconsInternalContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import type { SocialInputs } from './types'

export const socialIconsOperations = {
    internal: {
        /** Gives what is stored. The links are made of it at each request. */
        readSpecial: defineSubOperation(socialIconsInternalContract.readSpecial, {
            read: true,
            shared: true,
            operation: ({ prisma, params: { special } }): Promise<SocialInputs | null> => (
                prisma.socialIcons.findUnique({ where: { special }, select: socialInputsSelection })
            ),
        }),
    },
} as const
