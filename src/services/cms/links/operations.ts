import '@ow-server-only'
import { cmsLinkContract, cmsLinkFollowContract, cmsLinkInternalContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'

const create = defineSubOperation(cmsLinkInternalContract.create, {
    read: false,
    operation: ({ data, prisma }) => prisma.cmsLink.create({ data }),
})

const createSpecial = defineSubOperation(cmsLinkInternalContract.createSpecial, {
    read: false,
    operation: ({ prisma, params: { special } }) => prisma.cmsLink.create({
        data: { url: './', text: 'Lenketekst', special },
    }),
})

export const cmsLinkOperations = {
    create,
    createSpecial,

    destroy: defineSubOperation(cmsLinkInternalContract.destroy, {
        read: false,
        operation: async ({ params, prisma }) => {
            const cmsLink = await prisma.cmsLink.findUniqueOrThrow({
                where: {
                    id: params.linkId
                }
            })
            if (cmsLink.special) throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette en spesiell CMS-lenke')
            await prisma.cmsLink.delete({
                where: {
                    id: params.linkId
                }
            })
        }
    }),

    update: defineSubOperation(cmsLinkContract.update, {
        read: false,
        operation: ({ prisma, params, data }) =>
            prisma.cmsLink.update({
                where: {
                    id: params.linkId
                },
                data
            }),
    }),

    /** Does nothing itself: what comes of a link being followed is its owner's, in the `afterRun` of its implementation. */
    follow: defineSubOperation(cmsLinkFollowContract.follow, {
        read: false,
        operation: () => undefined,
    }),

    readSpecial: defineSubOperation(cmsLinkContract.read, {
        read: true,
        shared: true,
        operation: async ({ prisma, params: { special } }) => {
            const cmsLink = await prisma.cmsLink.findUnique({
                where: { special }
            })
            if (cmsLink) return cmsLink
            logger.error(`Could not find special cms link with special ${special} - creating it!`)
            return await createSpecial.internalCall({ params: { special } })
        },
    }),

    /**
     * Check if a link with id is special with special atribute
     * in the provided special array
     * This is useful to do ownership checks for services using special links.
     */
    isSpecial: defineSubOperation(cmsLinkInternalContract.isSpecial, {
        read: true,
        operation: async ({ params, prisma }) => {
            const link = await prisma.cmsLink.findUnique({
                where: {
                    id: params.linkId,
                },
                select: {
                    special: true
                }
            })
            if (!link) throw new ServiceError('NOT FOUND', 'Fant ikke lenken')
            if (!link.special) return false
            return params.special.includes(link.special)
        }
    })
} as const
