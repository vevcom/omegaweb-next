import '@ow-server-only'
import { bulshitContract } from './contract'
import { bulshitFilterSelection, bulshitPageOrder } from './constants'
import { defineOperation } from '@/services/serviceOperation'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'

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
                ...sortedPageSelection(params.paging.page, bulshitPageOrder),
                select: bulshitFilterSelection,
            })
    }),
} as const
