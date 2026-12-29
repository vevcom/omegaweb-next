import '@ow-server-only'
import { eventTagContract } from './contract'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'

export const eventTagOperations = {
    read: defineOperation(eventTagContract.read, {
        read: true,
        operation: ({ prisma, params: { id } }) =>
            prisma8Of(prisma).orm.public.EventTag.whereUnique({ id }).firstOrThrow()
    }),
    readAll: defineOperation(eventTagContract.readAll, {
        read: true,
        operation: async ({ prisma }) =>
            await prisma8Of(prisma).orm.public.EventTag.orderBy(({ id }) => id.asc()).all()
    }),
    create: defineOperation(eventTagContract.create, {
        read: false,
        operation: ({ prisma, data: { color, ...data } }) =>
            prisma8Of(prisma).orm.public.EventTag.create({
                ...data,
                colorR: color.red,
                colorG: color.green,
                colorB: color.blue,
            })
    }),
    update: defineOperation(eventTagContract.update, {
        read: false,
        operation: ({ prisma, params: { id }, data: { color, ...data } }) => orNotFound(
            prisma8Of(prisma).orm.public.EventTag.whereUnique({ id }).updateFirst({
                ...data,
                colorR: color?.red,
                colorG: color?.green,
                colorB: color?.blue,
            })
        )
    }),
    destroy: defineOperation(eventTagContract.destroy, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            await orNotFound(prisma8Of(prisma).orm.public.EventTag.whereUnique({ id }).select('id').deleteFirst())
        }
    }),
} as const
