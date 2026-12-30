import VevenAdapter from '@/auth/nextAuth/VevenAdapter'
import { prisma } from '@/prisma-pn-client-instance'
import { ServiceError } from '@/services/error'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { dispatchNext } from '@/services/notifications/methods/dispatchQueue'
import { notificationMethodOperations } from '@/services/notifications/methods/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { userOperations } from '@/services/users/operations'
import { sendThrough, startFakeMailServer } from 'tests/fakeMailServer'
import webPush from 'web-push'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { NotificationMethodGeneral } from '@/services/notifications/types'
import type { AdapterUser } from 'next-auth/adapters'

const feedOnly = { email: false, emailWeekly: false, push: false, feed: true }

const waysToCreate = [
    { way: 'by invitation', create: createByInvitation },
    { way: 'at the first login with Feide', create: createByFeideLogin },
]

let rootId: number

beforeEach(async () => {
    await prisma.notification.updateMany({ data: { feedDispatchedAt: new Date() } })
    rootId = (await rootNotificationChannel.read.internalCall({})).id
})

afterEach(async () => {
    jest.restoreAllMocks()
    await prisma.notification.deleteMany({ where: { title: 'test-new-user' } })
    await prisma.notificationChannel.deleteMany({ where: { name: 'test-new-user-channel' } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'testnewuser' } } })
})

describe.each(waysToCreate)('a user created $way', ({ create }) => {
    test('is subscribed to ROOT by the feed alone, and to nothing else', async () => {
        const userId = await create('testnewuser')

        const subscriptions = await prisma.notificationSubscription.findMany({
            where: { userId },
            select: { channelId: true, methods: { select: allNotificationMethodsOn } },
        })
        expect(subscriptions).toEqual([{ channelId: rootId, methods: feedOnly }])
    })

    test('is not created when the subscription fails', async () => {
        jest.spyOn(notificationSubscriptionOperations.internal.subscribeNewUser, 'internalCall')
            .mockRejectedValueOnce(new ServiceError('SERVER ERROR', 'subscription failed'))

        await expect(create('testnewuser')).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(await prisma.user.count({ where: { username: 'testnewuser' } })).toBe(0)
    })
})

describe('a notification in a channel under ROOT', () => {
    test('is in the feed of a new user, who is sent no mail and no push', async () => {
        const newUserId = await createByInvitation('testnewuser')
        const onEverythingId = await createByInvitation('testnewusereverything')
        await subscribe(onEverythingId, rootId, allNotificationMethodsOn)
        await prisma.browserPushSubscription.createMany({
            data: [newUserId, onEverythingId].map(userId => ({
                userId, pushServiceUrl: pushServiceUrlOf(userId), publicKey: 'key', authSecret: 'secret',
            })),
        })
        const mailServer = await startFakeMailServer()
        const sending = sendThrough(mailServer)
        const sendPush = jest.spyOn(webPush, 'sendNotification')
            .mockResolvedValue({ statusCode: 201, body: '', headers: {} })
        const notificationId = await notify(await createChannel(allNotificationMethodsOn))

        await dispatchNext('feed')
        await notificationMethodOperations.dispatchEmail.internalCall({ params: { notificationId } })
        await notificationMethodOperations.dispatchPush.internalCall({ params: { notificationId } })
        sending.close()
        await mailServer.stop()

        expect(await usersWithItem(notificationId)).toEqual([newUserId, onEverythingId])
        expect(mailServer.tried).toEqual(['testnewusereverything@example.com'])
        expect(sendPush.mock.calls.map(([browser]) => browser.endpoint)).toEqual([pushServiceUrlOf(onEverythingId)])
    })

    test('is not in the feed of one who turned it off on ROOT, nor of one without a subscription', async () => {
        const newUserId = await createByInvitation('testnewuser')
        const turnedOffId = await createByInvitation('testnewuseroff')
        await subscribe(turnedOffId, rootId, allNotificationMethodsOff)
        const withoutId = await createByInvitation('testnewuserwithout')
        await prisma.notificationSubscription.deleteMany({ where: { userId: withoutId } })

        const notificationId = await notify(await createChannel(allNotificationMethodsOn))
        await dispatchNext('feed')
        expect(await usersWithItem(notificationId)).toEqual([newUserId])
    })

    test('is in no feed when the channel does not offer it', async () => {
        await createByInvitation('testnewuser')

        const notificationId = await notify(await createChannel({ ...allNotificationMethodsOn, feed: false }))
        expect(await dispatchNext('feed')).toBe(true)
        expect(await usersWithItem(notificationId)).toEqual([])
    })

    test('follows what a user has chosen for the channel itself over ROOT', async () => {
        const newUserId = await createByInvitation('testnewuser')
        const offHereId = await createByInvitation('testnewuseroffhere')
        const channelId = await createChannel(allNotificationMethodsOn)
        await subscribe(offHereId, channelId, allNotificationMethodsOff)

        const notificationId = await notify(channelId)
        await dispatchNext('feed')
        expect(await usersWithItem(notificationId)).toEqual([newUserId])
    })
})

async function createByInvitation(username: string): Promise<number> {
    const user = await userOperations.create.internalCall({
        data: {
            username,
            email: `${username}@example.com`,
            firstname: 'Testine',
            lastname: 'Testesen',
            emailVerified: null,
        },
    })
    return user.id
}

async function createByFeideLogin(username: string): Promise<number> {
    const adapter: { createUser?: (user: AdapterUser) => unknown } = VevenAdapter(prisma)
    const email = `${username}@example.com`
    await adapter.createUser?.({
        id: '', username, email, emailVerified: null, firstname: 'Testine', lastname: 'Testesen',
    })
    return (await prisma.user.findUniqueOrThrow({ where: { email } })).id
}

async function subscribe(userId: number, channelId: number, methods: NotificationMethodGeneral) {
    await notificationSubscriptionOperations.update.internalCall({
        params: { userId, channelId },
        data: { ...methods, includeChildren: false },
    })
}

async function createChannel(availableMethods: NotificationMethodGeneral): Promise<number> {
    const channel = await manualNotificationChannelOperations.create.internalCall({
        data: {
            name: 'test-new-user-channel', description: '', parentId: rootId, availableMethods, visibilityRequirements: [],
        },
    })
    return channel.id
}

async function notify(channelId: number): Promise<number> {
    const { id } = await prisma.notification.create({
        data: { channelId, title: 'test-new-user', message: 'Hei' },
    })
    return id
}

async function usersWithItem(notificationId: number): Promise<number[]> {
    const items = await prisma.feedItem.findMany({ where: { notificationId }, orderBy: { userId: 'asc' } })
    return items.map(item => item.userId)
}

function pushServiceUrlOf(userId: number) {
    return `https://push.example.com/${userId}`
}
