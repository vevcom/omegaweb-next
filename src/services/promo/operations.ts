import '@ow-server-only'
import { promoContract } from './contract'
import { promoImageCollection } from './promoImageCollection'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { imageUploadTransaction } from '@/services/images/subservice/constants'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'

export const promoOperations = {
    create: defineOperation(promoContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const image = await promoImageCollection.internal.uploadImage.internalCall({ prisma, data })
            const promo = await promosWithImage(prisma).create({
                title: data.title,
                text: data.text,
                link: data.link,
                startDate: data.startDate,
                endDate: data.endDate,
                imageId: image.id,
            })
            return linked('Promo', promo)
        }
    }),
    update: defineOperation(promoContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Promo.whereUnique({ id: params.promoId }).updateFirst({
                title: data.title,
                text: data.text,
                link: data.link,
                startDate: data.startDate,
                endDate: data.endDate,
            })
        )
    }),
    updateImage: defineOperation(promoContract.updateImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const promo = prisma8Of(tx).orm.public.Promo.whereUnique({ id: params.promoId })
                const { imageId } = await promo.select('imageId').firstOrThrow()
                const uploadedImage =
                    await promoImageCollection.internal.uploadImage.internalCall({ prisma: tx, data })
                await orNotFound(promo.updateFirst({ imageId: uploadedImage.id }))
                await promoImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId }
                })
                return uploadedImage
            }, imageUploadTransaction)
            return newImage
        }
    }),
    read: defineOperation(promoContract.read, {
        read: true,
        operation: async ({ prisma, params: { promoId } }) =>
            linked('Promo', await promosWithImage(prisma).whereUnique({ id: promoId }).firstOrThrow())
    }),
    readAll: defineOperation(promoContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const promos = await promosWithImage(prisma).orderBy(promo => promo.startDate.desc()).all()
            return promos.map(promo => linked('Promo', promo))
        }
    }),
    // The banner currently live on the frontpage: whichever promo's period covers now, preferring
    // the most recently created one if several periods overlap.
    readActive: defineOperation(promoContract.readActive, {
        read: true,
        operation: async ({ prisma }) => {
            const now = new Date()
            const active = await promosWithImage(prisma)
                .where(({ startDate }) => startDate.lte(now))
                .where(({ endDate }) => endDate.gte(now))
                .orderBy(promo => promo.createdAt.desc())
                .first()
            return active && linked('Promo', active)
        }
    }),
    destroy: defineOperation(promoContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params: { promoId } }) => {
            await prisma.$transaction(async tx => {
                const { imageId } = await orNotFound(
                    prisma8Of(tx).orm.public.Promo.whereUnique({ id: promoId }).select('imageId').deleteFirst()
                )
                await promoImageCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId },
                })
            })
        }
    }),
    imageCollection: promoImageCollection,
} as const

function promosWithImage(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.Promo.include('image', image => image.with(withProcessedFiles))
}
