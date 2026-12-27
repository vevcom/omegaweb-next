import '@ow-server-only'
import { eventsNamedByTagInUse } from './constants'
import { eventTagContract } from './contract'
import { listInWords } from '@/lib/listInWords'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { Prisma } from '@/prisma-generated-pn-types'

export const eventTagOperations = {
    read: defineOperation(eventTagContract.read, {
        read: true,
        operation: async ({ prisma, params: { id } }) => await prisma.eventTag.findUniqueOrThrow({
            where: {
                id
            }
        })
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
            const tagged = { eventTagEvents: { some: { tagId: params.id } } } as const satisfies Prisma.EventWhereInput
            const count = await prisma.event.count({ where: tagged })
            if (count > 0) {
                const startingLast = await prisma.event.findMany({
                    where: tagged,
                    orderBy: [{ eventStart: 'desc' }, { id: 'desc' }],
                    take: eventsNamedByTagInUse,
                    select: { name: true },
                })
                throw new ServiceError('UNPERMITTED CASCADE', tagInUseMessage(count, startingLast))
            }

            await prisma.eventTag.delete({
                where: { id: params.id }
            })
        }
    }),
} as const

function tagInUseMessage(count: number, named: { name: string }[]) {
    const names = named.map(event => `«${event.name}»`)
    if (count === 1) return `Taggen brukes av arrangementet ${names[0]}. Ta den bort derfra før du sletter den.`

    const unnamed = count > named.length ? [`${count - named.length} til`] : []
    const events = listInWords([...names, ...unnamed])
    return `Taggen brukes av ${count} arrangementer: ${events}. Ta den bort fra dem før du sletter den.`
}
