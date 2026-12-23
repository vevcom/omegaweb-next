import '@ow-server-only'
import { specialEventTags } from './constants'
import { eventTagContract } from './contract'
import logger from '@/lib/logger'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'

export const eventTagOperations = {
    read: defineOperation(eventTagContract.read, {
        read: true,
        operation: async ({ prisma, params: { id } }) => await prisma.eventTag.findUniqueOrThrow({
            where: {
                id
            }
        })
    }),
    readSpecial: defineOperation(eventTagContract.readSpecial, {
        read: false,
        operation: async ({ prisma, params: { special } }) => {
            const tag = await prisma.eventTag.findUnique({
                where: {
                    special
                }
            })
            if (!tag) {
                logger.error(`Special event tag ${special} not found - creating it`)
                return await prisma.eventTag.create({
                    data: {
                        special,
                        ...specialEventTags[special]
                    }
                })
            }
            return tag
        }
    }),
    readAll: defineOperation(eventTagContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma.eventTag.findMany({ orderBy: { id: 'asc' } })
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
                    id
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
            const tag = await prisma.eventTag.findUniqueOrThrow({
                where: { id: params.id }
            })
            if (tag.special) {
                throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette spesialtagger')
            }
            await prisma.eventTag.delete({
                where: { id: params.id }
            })
        }
    }),
} as const
