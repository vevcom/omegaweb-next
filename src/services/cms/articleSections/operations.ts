import '@ow-server-only'
import { articleSectionContract, articleSectionInternalContract } from './contract'
import { articleSectionParts } from './constants'
import { createArticleSectionPart, putPartInArticleSection } from './createPart'
import { withPartIds } from './withPartIds'
import { withSectionRelations } from './withSectionRelations'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import {
    defineSubOperation,
} from '@/services/serviceOperation'
import type { articleSectionAddressSchema } from './schemas'
import type { ArticleSectionPart } from './types'
import type { z } from 'zod'

/** An article section is addressed by id or by name. */
const articleSectionWhere = (params: z.infer<typeof articleSectionAddressSchema>) => (
    params.articleSectionId !== undefined ? { id: params.articleSectionId } : { name: params.articleSectionName }
)

const destroyPart = {
    cmsImage: (id: number) => cmsImageOperations.destroy.internalCall({ params: { cmsImageId: id } }),
    cmsParagraph: (id: number) => cmsParagraphOperations.destroy.internalCall({ params: { paragraphId: id } }),
    cmsLink: (id: number) => cmsLinkOperations.destroy.internalCall({ params: { linkId: id } }),
} as const satisfies Record<ArticleSectionPart, (id: number) => Promise<void>>

const create = defineSubOperation(articleSectionInternalContract.create, {
    read: false,
    operation: async ({ prisma, data }) =>
        await prisma8Of(prisma).orm.public.ArticleSection.with(withSectionRelations).create(data)
})

const destroy = defineSubOperation(articleSectionInternalContract.destroy, {
    read: false,
    operation: ({ prisma, params }) => orNotFound(
        prisma8Of(prisma).orm.public.ArticleSection
            .with(withSectionRelations)
            .where(articleSectionWhere(params))
            .deleteFirst()
    )
})

export const articleSectionOperations = {
    create,
    destroy,
    /**
     * This is the function that updates an article section metadata about how the (cms)image is displayed
     * in the article section. It will also change the image size (resolution) based on the image size in
     * the article section
     * @param params - name or id
     * @param data - The position and size data
     */
    update: defineSubOperation(articleSectionContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.ArticleSection
                .with(withSectionRelations)
                .where(articleSectionWhere(params))
                .updateFirst({
                    imageSize: data.imageSize,
                    imagePosition: data.position,
                    background: data.background,
                })
        )
    }),

    /**
     * Adds a part - a cmsImage, cmsParagraph or cmsLink - to an article section, created empty by
     * its own service in the same transaction. An article section holds at most one of each, so
     * adding a part it already has is an error.
     * @param params - The name or id of the article section to add the part to
     * @param data - Which part to add
     * @returns - The updated article section
     */
    addPart: defineSubOperation(articleSectionContract.addPart, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const { ArticleSection } = prisma8Of(prisma).orm.public
            const articleSection = await ArticleSection.with(withPartIds).where(articleSectionWhere(params)).first()
            if (!articleSection) {
                throw new ServiceError('NOT FOUND', 'Fant ikke artikkelseksjonen')
            }
            if (articleSection[data.part]) {
                throw new ServiceError('BAD PARAMETERS', `ArticleSection already has ${data.part}`)
            }

            const part = await createArticleSectionPart[data.part](prisma)
            await putPartInArticleSection[data.part](prisma, part.id, articleSection.id)
            return await ArticleSection.with(withSectionRelations).whereUnique({ id: articleSection.id }).firstOrThrow()
        },
    }),

    /** The removal of a part of a section an owner has outside any article, which stays without parts. */
    removePartKeepingSection: removePart({ destroyOnEmpty: false }),

    /** The removal of a part in an article, whose section is taken away with its last part. */
    removePartInArticle: removePart({ destroyOnEmpty: true }),
} as const

/**
 * Removes a part - a cmsImage, cmsParagraph or cmsLink - from an article section by deleting
 * it, which sets the part to null on the section. With destroyOnEmpty, the section itself is
 * removed once its last part goes: an article wants its empty sections gone, while a service
 * that uses one article section keeps it however empty.
 */
function removePart({ destroyOnEmpty }: { destroyOnEmpty: boolean }) {
    return defineSubOperation(articleSectionContract.removePart, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const { ArticleSection } = prisma8Of(prisma).orm.public
            const articleSection = await ArticleSection.with(withPartIds).where(articleSectionWhere(params)).first()
            if (!articleSection) {
                throw new ServiceError('NOT FOUND', 'Fant ikke artikkelseksjonen')
            }
            const part = articleSection[data.part]
            if (!part) {
                throw new ServiceError('BAD PARAMETERS', `ArticleSection does not have ${data.part}`)
            }

            await destroyPart[data.part](part.id)

            const isEmptyNow = articleSectionParts.every(kind => kind === data.part || !articleSection[kind])
            if (destroyOnEmpty && isEmptyNow) {
                return destroy.internalCall({ params: { articleSectionId: articleSection.id } })
            }

            return await ArticleSection.with(withSectionRelations).whereUnique({ id: articleSection.id }).firstOrThrow()
        }
    })
}
