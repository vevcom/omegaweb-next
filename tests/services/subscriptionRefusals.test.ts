import { prisma } from '@/prisma-pn-client-instance'
import { browserPushSubscriptionOperations } from '@/services/notifications/browserPushSubscription/operations'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { texts } from '@/services/notifications/texts'
import { refusedAt } from 'tests/utils'
import { afterEach, describe, expect, test } from '@jest/globals'

const username = 'test-refused-subscriber'
const createdChannelIds: number[] = []

afterEach(async () => {
    await Promise.all(createdChannelIds.map(id => manualNotificationChannelOperations.destroy.internalCall({
        params: { id },
    })))
    createdChannelIds.length = 0
    await prisma.user.deleteMany({ where: { username } })
})

describe('a user is refused', () => {
    test('a method the channel does not offer', async () => {
        const user = await createUser()
        const root = await specialNotificationChannelOperations.channels.ROOT.read.internalCall({})
        const channel = await manualNotificationChannelOperations.create.internalCall({
            data: {
                name: 'test-email-only',
                description: '',
                parentId: root.id,
                availableMethods: { ...allNotificationMethodsOff, email: true },
            },
        })
        createdChannelIds.push(channel.id)

        const params = { userId: user.id, channelId: channel.id }
        await expect(notificationSubscriptionOperations.update.internalCall({
            params,
            data: { ...allNotificationMethodsOn, includeChildren: false },
        })).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: texts.methodsNotAvailable }],
        })
        expect(await prisma.notificationSubscription.count({ where: params })).toBe(0)
    })

    test('a push service that is not one of those the browsers use', async () => {
        const user = await createUser()

        await expect(browserPushSubscriptionOperations.create.internalCall({
            params: { userId: user.id },
            data: { pushServiceUrl: 'https://push.apple.com.example.com/abc', publicKey: 'key', authSecret: 'secret' },
        })).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            ...refusedAt(['pushServiceUrl'], texts.unknownPushService),
        })
        expect(await prisma.browserPushSubscription.count({ where: { userId: user.id } })).toBe(0)
    })
})

function createUser() {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
}
