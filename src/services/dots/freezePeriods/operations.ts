import '@ow-server-only'
import { dotFreezePeriodContract } from './contract'
import { orNotFound } from '@/prisma/prisma8/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'

export const dotFreezePeriodOperations = {
    create: defineOperation(dotFreezePeriodContract.create, {
        read: false,
        operation: async ({ prisma, data }) => prisma8Of(prisma).orm.public.DotFreezePeriod.create(data),
    }),

    readAll: defineOperation(dotFreezePeriodContract.readAll, {
        read: true,
        operation: async ({ prisma }) => prisma8Of(prisma).orm.public.DotFreezePeriod
            .orderBy(period => period.start.desc())
            .all(),
    }),

    update: defineOperation(dotFreezePeriodContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => orNotFound(
            await prisma8Of(prisma).orm.public.DotFreezePeriod.whereUnique({ id: params.id }).updateFirst(data)
        ),
    }),

    destroy: defineOperation(dotFreezePeriodContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => orNotFound(
            await prisma8Of(prisma).orm.public.DotFreezePeriod.whereUnique({ id: params.id }).deleteFirst()
        ),
    }),
} as const
