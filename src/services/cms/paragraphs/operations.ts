import '@ow-server-only'
import { cmsParagraphContract, cmsParagraphInternalContract } from './contract'
import { maxContentHtmlLength } from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'
import { HtmlTooLongError, markdownToSafeHtml } from '@/lib/html/safeHtml'

const tooLargeMessage = 'Avsnittet blir for stort. Del det opp, eller bruk færre lenker.'

const create = defineSubOperation(cmsParagraphInternalContract.create, {
    read: false,
    operation: async ({ data, prisma }) => await prisma8Of(prisma).orm.public.CmsParagraph.create(data),
})

const createSpecial = defineSubOperation(cmsParagraphInternalContract.createSpecial, {
    read: false,
    operation: async ({ params, prisma }) => await prisma8Of(prisma).orm.public.CmsParagraph.create({
        special: params.special,
    }),
})

export const cmsParagraphOperations = {
    create,
    createSpecial,

    destroy: defineSubOperation(cmsParagraphInternalContract.destroy, {
        read: false,
        operation: async ({ params, prisma }) => {
            const paragraph = prisma8Of(prisma).orm.public.CmsParagraph.whereUnique({ id: params.paragraphId })
            const { special } = await paragraph.select('special').firstOrThrow()
            if (special) {
                throw new ServiceError('BAD PARAMETERS', 'Spesielle avsnitt kan ikke slettes')
            }
            await orNotFound(paragraph.select('id').deleteFirst())
        }
    }),

    readSpecial: defineSubOperation(cmsParagraphContract.read, {
        read: true,
        shared: true,
        operation: async ({ params, prisma }) => {
            const paragraph = await prisma8Of(prisma).orm.public.CmsParagraph.where({ special: params.special }).first()
            if (paragraph) return paragraph
            logger.error(`Could not find special cms paragraph with special ${params.special} - creating it!`)
            return await createSpecial.internalCall({ params: { special: params.special } })
        },
    }),

    updateContent: defineSubOperation(cmsParagraphContract.updateContent, {
        read: false,
        operation: async ({ params, prisma, data }) => {
            const safeHtml = await markdownToSafeHtml(data.markdown, {
                strikethrough: true,
                maxLength: maxContentHtmlLength,
            }).catch((error: unknown) => {
                throw error instanceof HtmlTooLongError
                    ? new ServiceError('BAD PARAMETERS', tooLargeMessage)
                    : new ServiceError('BAD PARAMETERS', 'Ugyldig Markdown')
            })
            const contentHtml = safeHtml
                .replace(/<img[^>]*>/g, 'Bilder i markdown er ikke støttet. Bruk det innebygde bildeverktøyet.')
            if (contentHtml.length > maxContentHtmlLength) throw new ServiceError('BAD PARAMETERS', tooLargeMessage)
            return await orNotFound(
                prisma8Of(prisma).orm.public.CmsParagraph
                    .whereUnique({ id: params.paragraphId })
                    .updateFirst({ contentMd: data.markdown, contentHtml })
            )
        }
    }),

    /**
     * Check if a paragraph with id is special with special atribute
     * in the provided special array
     * This is useful to do ownership checks for services using special paragraphs.
     */
    isSpecial: defineSubOperation(cmsParagraphInternalContract.isSpecial, {
        read: true,
        operation: async ({ params, prisma }) => {
            const paragraph = await prisma8Of(prisma).orm.public.CmsParagraph
                .whereUnique({ id: params.paragraphId })
                .select('special')
                .first()
            if (!paragraph) throw new ServiceError('NOT FOUND', 'Fant ikke avsnittet')
            if (!paragraph.special) return false
            return params.special.includes(paragraph.special)
        }
    })
} as const
