import '@ow-server-only'
import { bulshitContract, bulshitInternalContract } from './contract'
import { bulshitFilterSelection } from './constants'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { cursorPagingSelection } from '@/lib/paging/cursorPagingSelection'

export const bulshitOperations = {
    create: defineOperation(bulshitContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.bulshitPosterId }),
        operation: async ({ prisma, data, params }) => {
            await prisma.bulshit.create({
                data: {
                    ...data,
                    bulshitPoster: {
                        connect: {
                            id: params.bulshitPosterId
                        }
                    }
                }
            })
        }
    }),
    readPage: defineOperation(bulshitContract.readPage, {
        read: true,
        operation: async ({ prisma, params }) =>
            prisma.bulshit.findMany({
                // `timestamp` alone is not a total order - the dev seed gives a whole batch the
                // same one - while the cursor is `id`. Without `id` in the ordering a page
                // boundary falling inside a group of tied timestamps skips or repeats quotes.
                orderBy: [
                    { timestamp: 'desc' },
                    { id: 'desc' },
                ],
                ...cursorPagingSelection(params.paging.page),
                select: bulshitFilterSelection,
            })
    }),
    internal: {
        /** The quotes they posted stay, without them. */
        forgetUser: defineSubOperation(bulshitInternalContract.forgetUser, {
            read: false,
            operation: async ({ prisma, params }) => {
                await prisma.bulshit.updateMany({
                    where: { bulshitPosterId: params.userId },
                    data: { bulshitPosterId: null },
                })
            },
        }),
    },
} as const
