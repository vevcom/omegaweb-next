import '@ow-server-only'
import { bulshitContract } from './contract'
import { bulshitFieldsToExpose } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'

export const bulshitOperations = {
    create: defineOperation(bulshitContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.bulshitPosterId }),
        operation: async ({ prisma, data, params }) => {
            await prisma8Of(prisma).orm.public.Bulshit.create({ ...data, bulshitPosterId: params.bulshitPosterId })
        }
    }),
    readPage: defineOperation(bulshitContract.readPage, {
        read: true,
        operation: async ({ prisma, params: { paging: { page } } }) => await prisma8Of(prisma).orm.public.Bulshit
            .select(...bulshitFieldsToExpose)
            .orderBy([row => row.timestamp.desc(), row => row.id.desc()])
            .with(sorted => page.cursor && sorted.cursor(page.cursor))
            .limit(page.pageSize)
            .all(),
    }),
} as const
