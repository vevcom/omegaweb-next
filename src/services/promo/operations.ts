import '@ow-server-only'
import { promoContract } from './contract'
import { promoImageCollection } from './promoImageCollection'
import { promoWithImageIncluder } from './constants'
import { defineOperation } from '@/services/serviceOperation'

export const promoOperations = {
    create: defineOperation(promoContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, data }) => prisma.$transaction(async tx => {
            const image = await promoImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
            return await tx.promo.create({
                data: {
                    title: data.title,
                    text: data.text,
                    link: data.link,
                    startDate: data.startDate,
                    endDate: data.endDate,
                    image: {
                        connect: {
                            id: image.id
                        }
                    }
                },
                include: promoWithImageIncluder,
            })
        }, { timeout: 20000 })
    }),
    update: defineOperation(promoContract.update, {
        read: false,
        operation: ({ prisma, params, data }) =>
            prisma.promo.update({
                where: {
                    id: params.promoId,
                },
                data: {
                    title: data.title,
                    text: data.text,
                    link: data.link,
                    startDate: data.startDate,
                    endDate: data.endDate,
                }
            })
    }),
    updateImage: defineOperation(promoContract.updateImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const existingPromo = await tx.promo.findUniqueOrThrow({
                    where: { id: params.promoId }
                })
                const uploadedImage =
                    await promoImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
                await tx.promo.update({
                    where: { id: existingPromo.id },
                    data: {
                        image: {
                            connect: {
                                id: uploadedImage.id
                            }
                        }
                    }
                })
                await promoImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId: existingPromo.imageId }
                })
                return uploadedImage
            }, { timeout: 20000 })
            return newImage
        }
    }),
    read: defineOperation(promoContract.read, {
        read: true,
        operation: async ({ prisma, params: { promoId } }) =>
            await prisma.promo.findUniqueOrThrow({
                where: {
                    id: promoId,
                },
                include: promoWithImageIncluder,
            })
    }),
    readAll: defineOperation(promoContract.readAll, {
        read: true,
        operation: async ({ prisma }) =>
            await prisma.promo.findMany({
                include: promoWithImageIncluder,
                orderBy: { startDate: 'desc' },
            })
    }),
    // The banner currently live on the frontpage: whichever promo's period covers now, preferring
    // the most recently created one if several periods overlap.
    readActive: defineOperation(promoContract.readActive, {
        read: true,
        operation: async ({ prisma }) => {
            const now = new Date()
            return await prisma.promo.findFirst({
                where: {
                    startDate: { lte: now },
                    endDate: { gte: now },
                },
                include: promoWithImageIncluder,
                orderBy: { createdAt: 'desc' },
            })
        }
    }),
    destroy: defineOperation(promoContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { promoId } }) => {
            await prisma.$transaction(async tx => {
                const promo = await tx.promo.delete({
                    where: {
                        id: promoId,
                    }
                })
                await promoImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: {
                        imageId: promo.imageId,
                    }
                })
            })
        }
    }),
    imageCollection: promoImageCollection,
} as const
