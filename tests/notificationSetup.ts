import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { jest } from '@jest/globals'
import type { NotificationMethods } from '@/services/notifications/types'
import type { UserFiltered } from '@/services/users/types'

export async function createTestUser(username: string): Promise<UserFiltered> {
    const user = await prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    return await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: userPrivateSelection,
    })
}

export async function subscribe(userId: number, channelId: number, methods: Partial<Record<NotificationMethods, boolean>>) {
    await prisma.notificationSubscription.create({
        data: {
            user: { connect: { id: userId } },
            channel: { connect: { id: channelId } },
            methods: {
                create: methods,
            },
        },
    })
}

export async function readRootChannelId(): Promise<number> {
    const channel = await prisma.notificationChannel.findUniqueOrThrow({
        where: { special: 'ROOT' },
        select: { id: true },
    })
    return channel.id
}

/** Runs something as if so many hours had passed, and puts the clock back. */
export async function withClockAhead<Result>(hours: number, run: () => Promise<Result>) {
    const realNow = Date.now
    const now = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + hours * 60 * 60 * 1000)
    try {
        return await run()
    } finally {
        now.mockRestore()
    }
}
