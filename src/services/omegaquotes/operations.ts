import '@ow-server-only'
import { omegaquoteContract } from './contract'
import { omegaQuoteFilterSelection, omegaquotePageOrder } from './constants'
import { newOmegaquoteNotificationChannel } from './newOmegaquoteNotificationChannel'
import { omegaquoteRoutes } from '@/app/(omegaweb)/omegaquotes/routes'
import { defineOperation } from '@/services/serviceOperation'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'

export const omegaquoteOperations = {
    create: defineOperation(omegaquoteContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userPosterId }),
        operation: async ({ prisma, data, params }) => {
            const results = await prisma.omegaQuote.create({
                data: {
                    ...data,
                    userPoster: {
                        connect: {
                            id: params.userPosterId
                        }
                    }
                }
            })

            await newOmegaquoteNotificationChannel.internal.createNotification.internalCall({
                data: {
                    title: 'Ny Omegaquote♪',
                    message: `${results.quote}\n - ${results.author}`,
                    url: omegaquoteRoutes.page.href,
                    audience: { permission: 'OMEGAQUOTES_USE' },
                },
            })
            return results
        }
    }),
    readPage: defineOperation(omegaquoteContract.readPage, {
        read: true,
        operation: async ({ prisma, params }) =>
            prisma.omegaQuote.findMany({
                ...sortedPageSelection(params.paging.page, omegaquotePageOrder),
                select: omegaQuoteFilterSelection,
            })
    }),
} as const
