import '@ow-server-only'
import { omegaquoteContract, omegaquoteInternalContract } from './contract'
import { omegaQuoteFilterSelection } from './constants'
import { newOmegaquoteNotificationChannel } from './newOmegaquoteNotificationChannel'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { cursorPagingSelection } from '@/lib/paging/cursorPagingSelection'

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
                    url: omegaLinks.omegaquotes(),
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
                orderBy: {
                    timestamp: 'desc',
                },
                ...cursorPagingSelection(params.paging.page),
                select: omegaQuoteFilterSelection,
            })
    }),
    internal: {
        /** The quotes they posted stay, without them. */
        forgetUser: defineSubOperation(omegaquoteInternalContract.forgetUser, {
            read: false,
            operation: async ({ prisma, params }) => {
                await prisma.omegaQuote.updateMany({
                    where: { userPosterId: params.userId },
                    data: { userPosterId: null },
                })
            },
        }),
    },
} as const
