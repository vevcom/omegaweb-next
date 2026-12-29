import '@ow-server-only'
import { flairContract } from './contract'
import { flairImageCollection } from './flairImageCollection'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { imageUploadTransaction } from '@/services/images/subservice/constants'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { defineOperation } from '@/services/serviceOperation'
import { takeAdvisoryLock } from '@/lib/advisoryLocks'
import { applyUniqueReordering } from '@/lib/reordering'
import type { Prisma } from '@/prisma-generated-pn-types'

const withImage = prisma8Of(root).orm.public.Flair
    .fragment(flairs => flairs.include('image', image => image.with(withProcessedFiles)))

export const flairOperations = {
    create: defineOperation(flairContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const image = await flairImageCollection.internal.uploadImage.internalCall({ prisma, data })
            await lockRanks(prisma)
            const { Flair } = prisma8Of(prisma).orm.public
            const { lastRank } = await Flair.aggregate(aggregate => ({ lastRank: aggregate.max('rank') }))
            return await Flair.create({
                name: data.name,
                rank: (lastRank ?? 0) + 1,
                colorR: data.color.red,
                colorG: data.color.green,
                colorB: data.color.blue,
                imageId: image.id,
            })
        }
    }),
    update: defineOperation(flairContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Flair.whereUnique({ id: params.flairId }).updateFirst({
                name: data.name,
                colorR: data.color?.red,
                colorG: data.color?.green,
                colorB: data.color?.blue,
            })
        )
    }),
    updateImage: defineOperation(flairContract.updateImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const flair = prisma8Of(tx).orm.public.Flair.whereUnique({ id: params.flairId })
                const { imageId } = await flair.select('imageId').firstOrThrow()
                const uploadedImage =
                    await flairImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
                await orNotFound(flair.updateFirst({ imageId: uploadedImage.id }))
                await flairImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId }
                })
                return uploadedImage
            }, imageUploadTransaction)
            return newImage
        }
    }),
    read: defineOperation(flairContract.read, {
        read: true,
        operation: async ({ prisma, params: { flairId } }) => {
            const { Flair } = prisma8Of(prisma).orm.public
            return linked('Flair', await Flair.with(withImage).whereUnique({ id: flairId }).firstOrThrow())
        }
    }),
    readAll: defineOperation(flairContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const { Flair } = prisma8Of(prisma).orm.public
            const flairs = await Flair.with(withImage).orderBy(({ rank }) => rank.asc()).all()
            return flairs.map(flair => linked('Flair', flair))
        }
    }),
    readUserFlairs: defineOperation(flairContract.readUserFlairs, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) => {
            const { flairs } = await prisma8Of(prisma).orm.public.User
                .whereUnique({ id: userId })
                .select('id')
                .include('flairs', flair => flair.with(withImage))
                .firstOrThrow()
            return flairs.map(flair => linked('Flair', flair))
        }
    }),
    assignToUser: defineOperation(flairContract.assignToUser, {
        read: false,
        operation: ({ prisma, params }) => orNotFound(
            prisma8Of(prisma).orm.public.Flair.whereUnique({ id: params.flairId }).updateFirst({
                user: users => users.connect({ id: params.userId }),
            })
        ),
    }),
    unAssignToUser: defineOperation(flairContract.unAssignToUser, {
        read: false,
        operation: async ({ prisma, params }) => {
            const { userFlairs, Flair } = prisma8Of(prisma).orm.public
            // `disconnect` fails when the user is gone. A is the flair, B the user.
            await userFlairs
                .where(held => held.A.eq(params.flairId))
                .where(held => held.B.eq(params.userId))
                .deleteAndCount()
            return await Flair.whereUnique({ id: params.flairId }).firstOrThrow()
        },
    }),
    destroy: defineOperation(flairContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { flairId } }) => {
            await prisma.$transaction(async tx => {
                await lockRanks(tx)
                const { Flair } = prisma8Of(tx).orm.public
                const { rank, imageId } = await orNotFound(
                    Flair.whereUnique({ id: flairId }).select('rank', 'imageId').deleteFirst()
                )
                const flairsBelow = await Flair
                    .where(flair => flair.rank.gt(rank))
                    .orderBy(flair => flair.rank.asc())
                    .select('id', 'rank')
                    .all()
                // The flairs below move up one step to close the gap. One at a time, from the top: each
                // move frees the rank the next one moves into, which keeps the unique rank satisfied.
                for (const { id, rank: rankOfBelow } of flairsBelow) {
                    await orNotFound(Flair.whereUnique({ id }).updateFirst({ rank: rankOfBelow - 1 }))
                }
                await flairImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId },
                })
            })
        }
    }),
    /** Gives the flairs their ranks from first to last, given every flair's id once. */
    reorder: defineOperation(flairContract.reorder, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data: { flairIds } }) => {
            await lockRanks(prisma)
            const { Flair } = prisma8Of(prisma).orm.public
            const flairs = await Flair.select('id').all()
            await applyUniqueReordering(flairIds, flairs.map(({ id }) => id), (id, rank) => (
                orNotFound(Flair.whereUnique({ id }).updateFirst({ rank }))
            ))
        },
    }),
    imageCollection: flairImageCollection,
} as const

/**
 * Flairs are ordered by rank, and rank 1 is shown first. Every operation that changes ranks takes
 * this lock, which keeps the ranks 1, 2, 3, ... with no gaps and no two moves crossing.
 */
async function lockRanks(tx: Prisma.TransactionClient) {
    await takeAdvisoryLock(tx, 'flairRanks')
}
