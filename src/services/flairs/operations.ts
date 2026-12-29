import '@ow-server-only'
import { flairContract } from './contract'
import { flairImageCollection } from './flairImageCollection'
import { defineOperation } from '@/services/serviceOperation'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { takeAdvisoryLock } from '@/lib/advisoryLocks'
import { applyReordering } from '@/lib/reordering'
import type { Prisma } from '@/prisma-generated-pn-types'

export const flairOperations = {
    create: defineOperation(flairContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, data }) => prisma.$transaction(async tx => {
            const image = await flairImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
            await lockRanks(tx)
            const { _max: { rank: lastRank } } = await tx.flair.aggregate({ _max: { rank: true } })
            return await tx.flair.create({
                data: {
                    name: data.name,
                    rank: (lastRank ?? 0) + 1,
                    colorR: data.color.red,
                    colorG: data.color.green,
                    colorB: data.color.blue,
                    image: {
                        connect: {
                            id: image.id
                        }
                    }
                }
            })
        }, { timeout: 20000 })
    }),
    update: defineOperation(flairContract.update, {
        read: false,
        operation: ({ prisma, params, data }) =>
            prisma.flair.update({
                where: {
                    id: params.flairId,
                },
                data: {
                    name: data.name,
                    colorR: data.color?.red,
                    colorG: data.color?.green,
                    colorB: data.color?.blue,
                }
            })
    }),
    updateImage: defineOperation(flairContract.updateImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const existingFlair = await tx.flair.findUniqueOrThrow({
                    where: { id: params.flairId }
                })
                const uploadedImage =
                    await flairImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
                await tx.flair.update({
                    where: { id: existingFlair.id },
                    data: {
                        image: {
                            connect: {
                                id: uploadedImage.id
                            }
                        }
                    }
                })
                if (existingFlair.imageId) {
                    await flairImageCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: existingFlair.imageId }
                    })
                }
                return uploadedImage
            }, { timeout: 20000 })
            return newImage
        }
    }),
    read: defineOperation(flairContract.read, {
        read: true,
        operation: async ({ prisma, params: { flairId } }) =>
            await prisma.flair.findUniqueOrThrow({
                where: {
                    id: flairId,
                },
                include: {
                    image: { include: expandedImageIncluder }
                }
            })
    }),
    readAll: defineOperation(flairContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma.flair.findMany({
            include: {
                image: { include: expandedImageIncluder }
            },
            orderBy: { rank: 'asc' }
        })
    }),
    readUserFlairs: defineOperation(flairContract.readUserFlairs, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) =>
            await prisma.user.findUniqueOrThrow({
                where: {
                    id: userId,
                },
                select: {
                    flairs: {
                        include: {
                            image: { include: expandedImageIncluder }
                        }
                    },
                }
            }).then(user => user.flairs)
    }),
    assignToUser: defineOperation(flairContract.assignToUser, {
        read: false,
        operation: async ({ prisma, params }) =>
            await prisma.flair.update({
                where: {
                    id: params.flairId,
                },
                data: {
                    user: {
                        connect: {
                            id: params.userId
                        }
                    }
                }
            }),
    }),
    unAssignToUser: defineOperation(flairContract.unAssignToUser, {
        read: false,
        operation: async ({ prisma, params }) =>
            await prisma.flair.update({
                where: {
                    id: params.flairId,
                },
                data: {
                    user: {
                        disconnect: {
                            id: params.userId
                        }
                    }
                }
            }),
    }),
    destroy: defineOperation(flairContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { flairId } }) => {
            await prisma.$transaction(async tx => {
                await lockRanks(tx)
                const flair = await tx.flair.delete({
                    where: {
                        id: flairId,
                    }
                })
                // The flairs below move up one step to close the gap. One at a time, from the top: each
                // move frees the rank the next one moves into, which keeps the unique rank satisfied.
                const flairsBelow = await tx.flair.findMany({
                    where: { rank: { gt: flair.rank } },
                    orderBy: { rank: 'asc' },
                    select: { id: true, rank: true },
                })
                await flairsBelow.reduce((previousMove, flairBelow) => previousMove.then(async () => {
                    await tx.flair.update({ where: { id: flairBelow.id }, data: { rank: flairBelow.rank - 1 } })
                }), Promise.resolve())
                await flairImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: {
                        imageId: flair.imageId,
                    }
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
            const flairs = await prisma.flair.findMany({ select: { id: true } })
            const setRank = (id: number, rank: number) => prisma.flair.update({ where: { id }, data: { rank } })
            // By way of the negatives, since the rank is unique and no flair can take one another still holds.
            await applyReordering(flairIds, flairs.map(flair => flair.id), (id, position) => setRank(id, -(position + 1)))
            await Promise.all(flairIds.map((id, position) => setRank(id, position + 1)))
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
