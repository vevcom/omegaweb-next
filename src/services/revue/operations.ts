import '@ow-server-only'
import { revueContract } from './contract'
import { revueGroupOperations } from './groups/operations'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementArticleOperations } from '@/cms/articles/implement'
import { withArticleRelations } from '@/cms/articles/withArticleRelations'
import { withOwnedParts } from '@/cms/articles/withOwnedParts'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { defineOperation } from '@/services/serviceOperation'

const article = implementArticleOperations(revueContract.article, {
    authorizerData: () => ({}),
    ownedArticles: async ({ prisma, implementationParams }) => {
        const revue = await prisma8Of(prisma).orm.public.Revue
            .whereUnique({ id: implementationParams.revueId })
            .select('id')
            .include('article', articleOfRevue => articleOfRevue.with(withOwnedParts))
            .firstOrThrow()
        return [linked('Revue', revue).article]
    },
})

export const revueOperations = {
    /** Makes a revue, with the groups given put in it at their orders. */
    create: defineOperation(revueContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, data: { name, groups = [], ...revueData } }) => prisma.$transaction(async tx => {
            const createdArticle = await article.internal.create.internalCall({
                prisma: tx,
                data: { name },
            })
            const revue = await prisma8Of(tx).orm.public.Revue.create({
                ...revueData,
                articleId: createdArticle.id,
                name: createdArticle.name,
            })
            for (const group of groups) {
                await revueGroupOperations.internal.addToRevue.internalCall({
                    prisma: tx,
                    params: { revueId: revue.id },
                    data: group,
                })
            }
            return revue
        }),
    }),

    /** The newest revue comes first, which is the most current one. */
    readMany: defineOperation(revueContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const revues = await prisma8Of(prisma).orm.public.Revue
                .include('article', articleOfRevue => articleOfRevue
                    .select('id')
                    .include('coverImage', coverImage => coverImage.with(withLinkedImage)))
                .orderBy(({ year }) => year.desc())
                .all()
            return revues.map(row => {
                const { article: { coverImage }, ...revue } = linked('Revue', row)
                return { ...revue, article: { coverImage } }
            })
        },
    }),

    read: defineOperation(revueContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const revue = await prisma8Of(prisma).orm.public.Revue
                .where({ year: params.year })
                .include('article', articleOfRevue => articleOfRevue.with(withArticleRelations))
                .firstOrThrow()
            return linked('Revue', revue)
        },
    }),

    update: defineOperation(revueContract.update, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params, data: { name, ...revueData } }) => prisma.$transaction(async tx => {
            const revue = prisma8Of(tx).orm.public.Revue.whereUnique({ id: params.revueId })
            if (name !== undefined) {
                // The revue's name is its article's, and follows it.
                const { articleId } = await revue.select('articleId').firstOrThrow()
                await article.internal.update.internalCall({ prisma: tx, params: { articleId }, data: { name } })
            }
            return await orNotFound(revue.updateFirst(revueData))
        }),
    }),

    destroy: defineOperation(revueContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params }) => prisma.$transaction(async tx => {
            const { articleId } = await orNotFound(
                prisma8Of(tx).orm.public.Revue.whereUnique({ id: params.revueId }).select('articleId').deleteFirst()
            )
            await article.internal.destroy.internalCall({ prisma: tx, params: { articleId } })
        }),
    }),

    article,
} as const
