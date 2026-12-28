import '@ow-server-only'
import { omegaquoteContract } from './contract'
import { omegaQuoteFieldsToExpose } from './constants'
import { newOmegaquoteNotificationChannel } from './newOmegaquoteNotificationChannel'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'

export const omegaquoteOperations = {
    create: defineOperation(omegaquoteContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userPosterId }),
        operation: async ({ prisma, data, params }) => {
            const results = await prisma8Of(prisma).orm.public.OmegaQuote.create({
                ...data,
                userPosterId: params.userPosterId,
            })

            await newOmegaquoteNotificationChannel.internal.createNotification.internalCall({
                data: {
                    title: 'Ny Omegaquote♪',
                    message: `${results.quote}\n - ${results.author}`,
                    url: omegaLinks.omegaquotes(),
                    audience: { permission: 'OMEGAQUOTES_USE' },
                },
            })
            return results
        }
    }),
    readPage: defineOperation(omegaquoteContract.readPage, {
        read: true,
        operation: async ({ prisma, params: { paging: { page } } }) => await prisma8Of(prisma).orm.public.OmegaQuote
            .select(...omegaQuoteFieldsToExpose)
            .orderBy([row => row.timestamp.desc(), row => row.id.desc()])
            .with(sorted => page.cursor && sorted.cursor(page.cursor))
            .limit(page.pageSize)
            .all(),
    }),
} as const
