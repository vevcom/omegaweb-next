import '@ow-server-only'
import { dotContract, dotInternalContract } from './contract'
import { dotsIncluder } from './constants'
import { dotLib } from './lib'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { DotExpanded } from './types'

const numberOfActiveDotsForUser = defineSubOperation(dotInternalContract.numberOfActiveDotsForUser, {
    read: true,
    operation: async ({ prisma, params }) => {
        const expandedDots = await readExpandedDotsOfUser(prisma, params.userId)
        return expandedDots.reduce((total, dot) => total + dot.valueLeft, 0)
    },
})

const createInternal = defineSubOperation(dotInternalContract.createInternal, {
    read: false,
    operation: async ({ prisma, params, data: { event, ...data } }) => prisma.dot.create({
        data: {
            ...data,
            ...(event && dotLib.forEvent(data.reason, event)),
            accuserId: params.accuserId,
        },
    }),
})

/** Gives every one of the users a dot of the same value and reason. A user listed twice gets one. */
const createManyInternal = defineSubOperation(dotInternalContract.createManyInternal, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        const given = dotLib.forEvent(data.reason, data.event)
        return prisma.dot.createMany({
            data: Array.from(new Set(data.userIds)).map(userId => ({
                userId,
                value: data.value,
                ...given,
                accuserId: params.accuserId,
            })),
        })
    },
})

export const dotOperations = {
    internal: {
        createInternal,
        createManyInternal,
        numberOfActiveDotsForUser,
    },
    create: defineOperation(dotContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.accuserId }),
        operation: ({ prisma, params, data }) => createInternal.internalCall({
            prisma,
            params,
            data: { ...data, event: null },
        }),
    }),

    update: defineOperation(dotContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => prisma.dot.update({
            where: {
                id: params.id,
            },
            data,
        }),
    }),

    destroy: defineOperation(dotContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => prisma.dot.delete({
            where: {
                id: params.id,
            },
        }),
    }),

    /**
     * Reads the dots of a user, expanded with the expiry of each dot value. Since expiry is infered
     * from the whole queue of dots, all dots of the user are read even when only the active ones are
     * returned - an expired dot still decides when the dots after it start expiring.
     *
     * @returns The dots in ascending order of expiry, i.e the dot that expires first comes first.
     */
    readForUser: defineOperation(dotContract.readForUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }): Promise<DotExpanded[]> => {
            const expandedDots = await readExpandedDotsOfUser(prisma, params.userId)
            return params.onlyActive ? expandedDots.filter(dot => dot.valueLeft > 0) : expandedDots
        },
    }),
} as const

/**
 * Every dot of the user, expanded with the expiry of each dot value. All of them are needed even
 * when only the active ones are wanted, since expiry is inferred from the whole queue of dots.
 */
async function readExpandedDotsOfUser(prisma: PrismaPossibleTransaction<false>, userId: number) {
    const [dots, freezePeriods] = await Promise.all([
        prisma.dot.findMany({
            where: {
                userId,
            },
            include: dotsIncluder,
        }),
        prisma.dotFreezePeriod.findMany(),
    ])
    return dotLib.expand(dots, freezePeriods)
}
