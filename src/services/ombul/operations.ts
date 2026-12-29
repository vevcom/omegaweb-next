import '@ow-server-only'
import { ombulContract } from './contract'
import { ombulStore } from './store'
import { ombulCoverCollection } from './ombulCoverCollection'
import { newOmbulNotificationChannel } from './newOmbulNotificationChannel'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import type { FieldsOf } from '@/prisma/types'

/** By year, then by issue within the year. */
const newestFirst = [
    (ombul: FieldsOf<'Ombul'>) => ombul.year.desc(),
    (ombul: FieldsOf<'Ombul'>) => ombul.issueNumber.desc(),
]

export const ombulOperations = {
    read: defineOperation(ombulContract.read, {
        read: true,
        operation: async ({ params, prisma }) =>
            linked('Ombul', await expandedOmbuls(prisma).whereUnique({ id: params.id }).firstOrThrow())
    }),

    readAll: defineOperation(ombulContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const ombuls = await expandedOmbuls(prisma).orderBy(newestFirst).all()
            return ombuls.map(ombul => linked('Ombul', ombul))
        }
    }),

    readLatest: defineOperation(ombulContract.readLatest, {
        read: true,
        operation: async ({ prisma }) => await prisma8Of(prisma).orm.public.Ombul.orderBy(newestFirst).first()
    }),

    /**
     * The pdf is stored before the row is written, since the row refers to it. A pdf whose ombul
     * is never committed is an orphan, which the store destroys. The notification waits until the
     * ombul is committed, so nobody is told about an ombul that was rolled back.
     */
    create: defineOperation(ombulContract.create, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ data, prisma }) => {
            const { ombulCoverImage, ombulFile, year, issueNumber, ...rest } = data

            const file = await ombulStore.createFile(ombulFile)
            const ombul = await prisma.$transaction(async tx => {
                const coverImage = await ombulCoverCollection.internal.uploadImage.internalCall({
                    prisma: tx,
                    data: {
                        imageFile: ombulCoverImage,
                        imageAlt: `Forsiden til ${rest.name}`,
                    }
                })

                // The paragraph is always created empty - it is filled in afterwards through
                // ombulOperations.updateParagraphContent.
                const paragraph = await cmsParagraphOperations.create.internalCall({
                    prisma: tx,
                    data: {},
                })

                return await prisma8Of(tx).orm.public.Ombul.create({
                    ...rest,
                    year,
                    issueNumber: issueNumber || await nextIssueNumber(tx, year),
                    coverImageId: coverImage.id,
                    paragraphId: paragraph.id,
                    fsLocation: file.name,
                })
            })

            await newOmbulNotificationChannel.internal.createNotification.internalCall({
                data: {
                    title: 'Ny ombul',
                    message: `Ny ombul er ute! ${ombul.name}`,
                    url: omegaLinks.ombul(ombul),
                    audience: { permission: 'OMBUL_USE' },
                },
            })

            return ombul
        }
    }),

    update: defineOperation(ombulContract.update, {
        read: false,
        operation: async ({ data, prisma, params }) =>
            linked('Ombul', await orNotFound(expandedOmbuls(prisma).whereUnique({ id: params.id }).updateFirst(data)))
    }),

    /** The old pdf is an orphan once the row refers to the new one, which the store destroys. */
    updateFile: defineOperation(ombulContract.updateFile, {
        read: false,
        operation: async ({ data, prisma, params }) => {
            const file = await ombulStore.createFile(data.ombulFile)
            return linked('Ombul', await orNotFound(
                expandedOmbuls(prisma).whereUnique({ id: params.id }).updateFirst({ fsLocation: file.name })
            ))
        }
    }),

    updateCoverImage: defineOperation(ombulContract.updateCoverImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const ombul = prisma8Of(tx).orm.public.Ombul.whereUnique({ id: params.ombulId }).select('coverImageId')
                const { coverImageId } = await ombul.firstOrThrow()

                const uploadedImage =
                    await ombulCoverCollection.internal.uploadImage.internalCall({ prisma: tx, data })

                await orNotFound(ombul.updateFirst({ coverImageId: uploadedImage.id }))

                await ombulCoverCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId: coverImageId }
                })

                return uploadedImage
            })
            return newImage
        }
    }),

    updateParagraphContent: cmsParagraphOperations.updateContent.implement(ombulContract.updateParagraphContent, {
        ownershipCheck: async ({ implementationParams, params, prisma }) =>
            (await prisma8Of(prisma).orm.public.Ombul
                .whereUnique({ id: implementationParams.ombulId })
                .select('paragraphId')
                .firstOrThrow()
            ).paragraphId === params.paragraphId
    }),

    /**
     * Everything the ombul owns goes in one transaction. The pdf and the cover image's files are
     * orphans once it has committed, which the store destroys.
     */
    destroy: defineOperation(ombulContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ params, prisma }) => {
            const ombul = await prisma.$transaction(async tx => {
                const deleted = await orNotFound(
                    prisma8Of(tx).orm.public.Ombul.whereUnique({ id: params.id }).deleteFirst()
                )
                await ombulCoverCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId: deleted.coverImageId }
                })
                await cmsParagraphOperations.destroy.internalCall({
                    prisma: tx,
                    params: { paragraphId: deleted.paragraphId }
                })
                return deleted
            })

            return ombul
        }
    }),

    imageCollection: ombulCoverCollection,
} as const

function expandedOmbuls(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.Ombul
        .include('coverImage', coverImage => coverImage.with(withProcessedFiles))
        .include('paragraph')
}

/** Issue numbers count up within a year, so the next one is one past the highest already written. */
async function nextIssueNumber(prisma: PrismaPossibleTransaction<false>, year: number): Promise<number> {
    const { latest } = await prisma8Of(prisma).orm.public.Ombul
        .where({ year })
        .aggregate(aggregate => ({ latest: aggregate.max('issueNumber') }))
    return (latest ?? 0) + 1
}
