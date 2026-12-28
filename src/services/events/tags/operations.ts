import '@ow-server-only'
import { shownEventTags } from './constants'
import { eventTagContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'

export const eventTagOperations = {
    read: defineOperation(eventTagContract.read, {
        read: true,
        operation: async ({ prisma, params: { id } }) => await prisma.eventTag.findUniqueOrThrow({
            where: {
                id,
                AND: shownEventTags,
            }
        })
    }),
    readAll: defineOperation(eventTagContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma.eventTag.findMany({
            where: shownEventTags,
            orderBy: { id: 'asc' },
        })
    }),
    create: defineOperation(eventTagContract.create, {
        read: false,
        operation: async ({ prisma, data: { color, ...data } }) =>
            await prisma.eventTag.create({
                data: {
                    ...data,
                    colorR: color.red,
                    colorG: color.green,
                    colorB: color.blue
                }
            })
    }),
    update: defineOperation(eventTagContract.update, {
        read: false,
        operation: async ({ prisma, params: { id }, data: { color, ...data } }) => {
            const colorR = color ? color.red : undefined
            const colorG = color ? color.green : undefined
            const colorB = color ? color.blue : undefined
            return await prisma.eventTag.update({
                where: {
                    id,
                    AND: shownEventTags,
                },
                data: {
                    ...data,
                    colorR,
                    colorG,
                    colorB,
                }
            })
        }
    }),
    destroy: defineOperation(eventTagContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.eventTag.delete({
                where: { id: params.id, AND: shownEventTags }
            })
        }
    }),
} as const
