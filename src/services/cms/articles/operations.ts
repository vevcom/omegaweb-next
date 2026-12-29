import '@ow-server-only'
import { maxSections } from './constants'
import { articleByIdContract, articleContract, articleInternalContract } from './contract'
import { withArticleRelations } from './withArticleRelations'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import { articleSectionParts } from '@/cms/articleSections/constants'
import { createArticleSectionPart, putPartInArticleSection } from '@/cms/articleSections/createPart'
import { cmsImageOperations } from '@/cms/images/operations'
import logger from '@/lib/logger'
import { ServiceError } from '@/services/error'
import type { ArticleSectionPart } from '@/cms/articleSections/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/** "Ny artikkel", or the first "Ny artikkel N" not taken - found in one query, not one per try. */
async function newArticleName(prisma: PrismaPossibleTransaction<false>) {
    const articles = await prisma8Of(prisma).orm.public.Article
        .where(({ name }) => name.like('Ny artikkel%'))
        .select('name')
        .all()
    const taken = new Set(articles.map(article => article.name))
    // One more candidate than names taken, so one of them is always free.
    return Array.from({ length: taken.size + 1 }, (_, index) => (index === 0 ? 'Ny artikkel' : `Ny artikkel ${index}`))
        .find(candidate => !taken.has(candidate)) ?? 'Ny artikkel'
}

const create = defineSubOperation(articleInternalContract.create, {
    read: false,
    operation: async ({ prisma, data }) => linked(
        'Article',
        await prisma8Of(prisma).orm.public.Article.with(withArticleRelations).create({
            name: data.name ?? await newArticleName(prisma),
            coverImage: coverImage => coverImage.create({}),
        }),
    )
})

const createSpecial = defineSubOperation(articleInternalContract.createSpecial, {
    read: false,
    operation: async ({ prisma, params }) => linked(
        'Article',
        await prisma8Of(prisma).orm.public.Article.with(withArticleRelations).create({
            name: `Regenerert spesiell ${params.special}`,
            coverImage: coverImage => coverImage.create({}),
            special: params.special,
        }),
    )
})

/**
 * Puts the sections of an article in the order given, which must name each of them once. The orders
 * already in use are dealt out anew, so nothing outside the article is touched.
 */
async function setSectionOrder(prisma: PrismaPossibleTransaction<false>, articleId: number, sectionIds: number[]) {
    const { ArticleSection } = prisma8Of(prisma).orm.public
    const sections = await ArticleSection
        .where({ articleId })
        .select('id', 'order')
        .orderBy(({ order }) => order.asc())
        .all()
    const remaining = new Set(sections.map(section => section.id))
    if (sectionIds.length !== sections.length || !sectionIds.every(id => remaining.delete(id))) {
        throw new ServiceError('BAD PARAMETERS', 'Rekkefølgen må inneholde alle seksjonene i artikkelen én gang.')
    }

    // Moved out of the way first: (articleId, order) is unique, so no section can take an order
    // another still holds.
    const setOrder = (id: number, order: number) => orNotFound(
        ArticleSection.whereUnique({ id }).select('id').updateFirst({ order })
    )
    for (const section of sections) await setOrder(section.id, -section.id)
    for (let index = 0; index < sections.length; index++) await setOrder(sectionIds[index], sections[index].order)
}

export const articleOperations = {
    create,
    createSpecial,
    destroy: defineSubOperation(articleByIdContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const { coverImageId } = await orNotFound(
                prisma8Of(prisma).orm.public.Article
                    .whereUnique({ id: params.articleId })
                    .select('coverImageId')
                    .deleteFirst()
            )
            await cmsImageOperations.destroy.internalCall({ params: { cmsImageId: coverImageId } })
        }
    }),
    readSpecial: defineSubOperation(articleInternalContract.readSpecial, {
        read: true,
        operation: async ({ prisma, params }) => {
            const article = await prisma8Of(prisma).orm.public.Article
                .with(withArticleRelations)
                .where({ special: params.special })
                .first()
            if (article) return linked('Article', article)
            logger.error(`Special article ${params.special} not found - creating it!`)
            return createSpecial.internalCall({ params: { special: params.special } })
        }
    }),
    /**
     * Update the article metadata like name
     */
    update: defineSubOperation(articleContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => linked('Article', await orNotFound(
            prisma8Of(prisma).orm.public.Article
                .with(withArticleRelations)
                .whereUnique({ id: params.articleId })
                .updateFirst(data)
        ))
    }),
    /** Adds a section where asked, or last, with the parts asked for created empty in the same write. */
    addSection: defineSubOperation(articleContract.addSection, {
        read: false,
        transaction: 'RUNS_IN',
        // The section and its parts are written together; each part is made by its own service.
        operation: async ({ prisma, params, data }) => {
            const { Article, ArticleSection } = prisma8Of(prisma).orm.public
            const article = Article.whereUnique({ id: params.articleId })
            if (!await article.select('id').first()) throw new ServiceError('NOT FOUND', 'Artikkel ikke funnet.')

            const sections = ArticleSection.where({ articleId: params.articleId })
            const { count, lastOrder } = await sections.aggregate(aggregate => ({
                count: aggregate.count(),
                lastOrder: aggregate.max('order'),
            }))
            if (count >= maxSections) {
                throw new ServiceError('BAD PARAMETERS', `Maks antall seksjoner er ${maxSections}`)
            }

            const parts: { kind: ArticleSectionPart, id: number }[] = []
            for (const kind of articleSectionParts.filter(part => data.includeParts[part])) {
                parts.push({ kind, id: (await createArticleSectionPart[kind](prisma)).id })
            }
            const created = await ArticleSection
                .select('id')
                .create({ articleId: params.articleId, order: (lastOrder ?? -1) + 1 })
            for (const { kind, id } of parts) await putPartInArticleSection[kind](prisma, id, created.id)
            if (data.afterSectionId !== undefined) {
                const others = await sections
                    .where(({ id }) => id.neq(created.id))
                    .select('id')
                    .orderBy(({ order }) => order.asc())
                    .all()
                const place = data.afterSectionId === null
                    ? 0
                    : others.findIndex(other => other.id === data.afterSectionId) + 1
                if (data.afterSectionId !== null && place === 0) {
                    throw new ServiceError('BAD PARAMETERS', 'Seksjonen det skal settes inn etter finnes ikke i artikkelen.')
                }
                const sectionIds = others.map(other => other.id)
                sectionIds.splice(place, 0, created.id)
                await setSectionOrder(prisma, params.articleId, sectionIds)
            }
            return linked(
                'Article',
                await Article.with(withArticleRelations).whereUnique({ id: params.articleId }).firstOrThrow(),
            )
        },
    }),
    reorderSections: defineSubOperation(articleContract.reorderSections, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            await setSectionOrder(prisma, params.articleId, data.sectionIds)
        },
    }),

    read: defineSubOperation(articleByIdContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const article = await prisma8Of(prisma).orm.public.Article
                .with(withArticleRelations)
                .whereUnique({ id: params.articleId })
                .first()
            if (!article) throw new ServiceError('NOT FOUND', 'Artikkel ikke funnet.')
            return linked('Article', article)
        }
    })
} as const
