import '@ow-server-only'
import { cmsLinkContract, cmsLinkInternalContract } from './contract'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'

const create = defineSubOperation(cmsLinkInternalContract.create, {
    read: false,
    operation: async ({ data, prisma }) => await prisma8Of(prisma).orm.public.CmsLink.create(data),
})

const createSpecial = defineSubOperation(cmsLinkInternalContract.createSpecial, {
    read: false,
    operation: async ({ prisma, params: { special } }) => await prisma8Of(prisma).orm.public.CmsLink.create({
        url: './',
        text: 'Lenketekst',
        special,
    }),
})

export const cmsLinkOperations = {
    create,
    createSpecial,

    destroy: defineSubOperation(cmsLinkInternalContract.destroy, {
        read: false,
        operation: async ({ params, prisma }) => {
            const cmsLink = prisma8Of(prisma).orm.public.CmsLink.whereUnique({ id: params.linkId })
            const { special } = await cmsLink.select('special').firstOrThrow()
            if (special) throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette en spesiell CMS-lenke')
            await orNotFound(cmsLink.select('id').deleteFirst())
        }
    }),

    update: defineSubOperation(cmsLinkContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.CmsLink.whereUnique({ id: params.linkId }).updateFirst(data)
        ),
    }),

    readSpecial: defineSubOperation(cmsLinkContract.read, {
        read: true,
        shared: true,
        operation: async ({ prisma, params: { special } }) => {
            const cmsLink = await prisma8Of(prisma).orm.public.CmsLink.where({ special }).first()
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
            const link = await prisma8Of(prisma).orm.public.CmsLink
                .whereUnique({ id: params.linkId })
                .select('special')
                .first()
            if (!link) throw new ServiceError('NOT FOUND', 'Fant ikke lenken')
            if (!link.special) return false
            return params.special.includes(link.special)
        }
    })
} as const
