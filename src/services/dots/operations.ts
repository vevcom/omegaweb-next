import '@ow-server-only'
import { dotContract, dotInternalContract } from './contract'
import { dotUserFields } from './constants'
import { expandDots } from './expandDots'
import { linked } from '@/prisma/prisma8/linked'
import { orNotFound } from '@/prisma/prisma8/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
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
    operation: async ({ prisma, params, data: { reasonContext, ...data } }) => prisma8Of(prisma).orm.public.Dot.create({
        ...data,
        reason: reasonWithContext(data.reason, reasonContext),
        accuserId: params.accuserId,
    }),
})

/** Gives every one of the users a dot of the same value and reason. A user listed twice gets one. */
const createManyInternal = defineSubOperation(dotInternalContract.createManyInternal, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        const reason = reasonWithContext(data.reason, data.reasonContext)
        const dots = Array.from(new Set(data.userIds)).map(userId => ({
            userId,
            value: data.value,
            reason,
            accuserId: params.accuserId,
        }))
        return { count: await prisma8Of(prisma).orm.public.Dot.createAndCount(dots) }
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
            data: { ...data, reasonContext: null },
        }),
    }),

    update: defineOperation(dotContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => orNotFound(
            await prisma8Of(prisma).orm.public.Dot.whereUnique({ id: params.id }).updateFirst(data)
        ),
    }),

    destroy: defineOperation(dotContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => orNotFound(
            await prisma8Of(prisma).orm.public.Dot.whereUnique({ id: params.id }).deleteFirst()
        ),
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
    const { orm } = prisma8Of(prisma)
    const [dots, freezePeriods] = await Promise.all([
        orm.public.Dot
            .where({ userId })
            .include('user', user => user.select(...dotUserFields))
            .include('accuser', accuser => accuser.select(...dotUserFields))
            .all(),
        orm.public.DotFreezePeriod.all(),
    ])
    return expandDots(
        dots.map(dot => ({ ...dot, user: linked('Dot', 'user', dot.user), accuser: linked('Dot', 'accuser', dot.accuser) })),
        freezePeriods,
    )
}

function reasonWithContext(reason: string, context: string | null): string {
    if (context === null) return reason
    return reason ? `${reason} (${context})` : context
}
