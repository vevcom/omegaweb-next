import '@ow-server-only'
import { revueContract, revueInternalContract } from './contract'
import { revueCardSelector, revueExpandedIncluder, shownRevueSelector, teaserArticleName } from './constants'
import { revueLib } from './lib'
import { revueGroupOperations } from './groups/operations'
import { articleRelationsIncluder } from '@/cms/articles/constants'
import { implementArticleOperations } from '@/cms/articles/implement'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'

const article = implementArticleOperations(revueContract.article, {
    authorizerData: () => ({}),
    ownedArticles: async ({ prisma, implementationParams }) => [
        (await prisma.revue.findUniqueOrThrow({
            where: { id: implementationParams.revueId },
            select: { article: { include: articleRelationsIncluder } },
        })).article,
    ],
})

const teaserArticle = implementArticleOperations(revueContract.teaserArticle, {
    authorizerData: () => ({}),
    ownedArticles: async ({ prisma, implementationParams }) => {
        const { teaserArticle: teaser } = await prisma.revue.findUniqueOrThrow({
            where: { id: implementationParams.revueId },
            select: { teaserArticle: { include: articleRelationsIncluder } },
        })
        return teaser ? [teaser] : []
    },
})

/** A revue made by the release before this one, while that still ran, has no teaser. */
const createMissingTeaserArticle = defineSubOperation(revueInternalContract.createMissingTeaserArticle, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        // Of those who read at once, the first makes it and the others wait here for it.
        await prisma.$queryRaw`SELECT id FROM "Revue" WHERE id = ${params.revueId} FOR UPDATE`
        const { teaserArticle: madeMeanwhile } = await prisma.revue.findUniqueOrThrow({
            where: { id: params.revueId },
            select: { teaserArticle: { include: articleRelationsIncluder } },
        })
        if (madeMeanwhile) return madeMeanwhile

        const created = await teaserArticle.internal.create.internalCall({ prisma, data: { name: teaserArticleName } })
        await prisma.revue.update({ where: { id: params.revueId }, data: { teaserArticleId: created.id } })
        return created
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
            const createdTeaser = await teaserArticle.internal.create.internalCall({
                prisma: tx,
                data: { name: teaserArticleName },
            })
            const revue = await tx.revue.create({
                data: {
                    ...revueData,
                    articleId: createdArticle.id,
                    name: createdArticle.name,
                    teaserArticleId: createdTeaser.id,
                },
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

    /** As everyone may be shown them. The newest revue comes first, which is the most current one. */
    readMany: defineOperation(revueContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const revues = await prisma.revue.findMany({ select: revueCardSelector, orderBy: { year: 'desc' } })
            const now = new Date()
            return revues.map(revue => {
                const shown = revueLib.shownToAll(revue, now)
                return { ...shown, coverImage: shown.released ? revue.article.coverImage.image : null }
            })
        },
    }),

    /** With the names and palettes of those not released. */
    readManyWithSecrets: defineOperation(revueContract.readManyWithSecrets, {
        read: true,
        operation: async ({ prisma }) => {
            const revues = await prisma.revue.findMany({ select: shownRevueSelector, orderBy: { year: 'desc' } })
            const now = new Date()
            return revues.map(revue => ({ ...revue, released: revueLib.isReleased(revue, now) }))
        },
    }),

    /** A revue as everyone may be shown it. */
    read: defineOperation(revueContract.read, {
        read: true,
        operation: async ({ prisma, params }) => revueLib.shownToAll(await prisma.revue.findUniqueOrThrow({
            where: { year: params.year },
            select: shownRevueSelector,
        }), new Date()),
    }),

    /** A revue with its own name, its palette and its article, which are secret until the release. */
    readWithSecrets: defineOperation(revueContract.readWithSecrets, {
        read: true,
        authorizerData: ({ prisma, params }) => prisma.revue.findUniqueOrThrow({
            where: { year: params.year },
            select: { releaseTime: true },
        }),
        operation: async ({ prisma, params }) => {
            const revue = await prisma.revue.findUniqueOrThrow({
                where: { year: params.year },
                include: revueExpandedIncluder,
            })
            return { ...revue, released: revueLib.isReleased(revue, new Date()) }
        },
    }),

    readTeaserArticle: defineOperation(revueContract.readTeaserArticle, {
        read: true,
        operation: async ({ prisma, params }) => {
            const revue = await prisma.revue.findUniqueOrThrow({
                where: { year: params.year },
                select: { id: true, teaserArticle: { include: articleRelationsIncluder } },
            })
            return revue.teaserArticle
                ?? createMissingTeaserArticle.internalCall({ params: { revueId: revue.id } })
        },
    }),

    update: defineOperation(revueContract.update, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params, data: { name, ...revueData } }) => prisma.$transaction(async tx => {
            if (name !== undefined) {
                // The revue's name is its article's, and follows it.
                const { articleId } = await tx.revue.findUniqueOrThrow({
                    where: { id: params.revueId },
                    select: { articleId: true },
                })
                await article.internal.update.internalCall({ prisma: tx, params: { articleId }, data: { name } })
            }
            return tx.revue.update({ where: { id: params.revueId }, data: revueData })
        }),
    }),

    destroy: defineOperation(revueContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params }) => prisma.$transaction(async tx => {
            const revue = await tx.revue.delete({ where: { id: params.revueId } })
            await article.internal.destroy.internalCall({ prisma: tx, params: { articleId: revue.articleId } })
            if (revue.teaserArticleId !== null) {
                await teaserArticle.internal.destroy.internalCall({
                    prisma: tx,
                    params: { articleId: revue.teaserArticleId },
                })
            }
        }),
    }),

    article,
    teaserArticle,

    internal: {
        createMissingTeaserArticle,
    },
} as const
