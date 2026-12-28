import { checksOf } from 'tests/migrations/checks'
import { createChatSpace } from 'tests/chatSpaces'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { chatDirectAndGroupNotificationChannel } from '@/services/chat/directAndGroupNotificationChannel'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { feedOperations } from '@/services/notifications/feed/operations'
import { dispatchNextFeedNotification } from '@/services/notifications/methods/dispatchQueue'
import { notificationMethodOperations } from '@/services/notifications/methods/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { workers } from '@/workers/definitions'
import { userPrivateSelection } from '@/services/users/constants'
import { Smorekopp } from '@/services/error'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { readFileSync } from 'node:fs'
import type { Page } from '@/lib/paging/types'
import type { NotificationMethodGeneral } from '@/services/notifications/types'
import type { UserFiltered } from '@/services/users/types'

type FeedPage = Page<number, { notificationId: number }>

const feedOnly = { ...allNotificationMethodsOff, feed: true }
const allButFeed = { ...allNotificationMethodsOn, feed: false }

let reader: UserFiltered
let other: UserFiltered
let channelId: number
const spaceIds: number[] = []

beforeAll(async () => {
    const migration = readFileSync('src/prisma/migrations/20261228170000_feed_item_archived/migration.sql', 'utf8')
    for (const check of checksOf(migration)) await prisma.$executeRawUnsafe(check)
})

beforeEach(async () => {
    await prisma.notification.updateMany({ data: { feedDispatchedAt: new Date() } })
    reader = await createUser('test-feed-reader')
    other = await createUser('test-feed-other')
    channelId = await createChannel(allNotificationMethodsOn)
})

afterEach(async () => {
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-feed' } } })
    await prisma.notificationChannel.deleteMany({ where: { name: 'test-feed-channel' } })
    await prisma.chatSpace.deleteMany({ where: { id: { in: spaceIds } } })
    spaceIds.length = 0
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-feed' } } })
})

describe('the worker', () => {
    test('puts a notification in the feed of those subscribed to it by that method', async () => {
        await subscribe(reader.id, channelId, feedOnly)
        await subscribe(other.id, channelId, allButFeed)
        const id = await notify(channelId)

        await workers.notifications.tick()
        expect(await dispatchNextFeedNotification()).toBe(false)
        expect(await feedIds(reader.id)).toEqual([id])
        expect(await feedIds(other.id)).toEqual([])
    })

    test('goes on to the next notification when one fails, and comes back to it later', async () => {
        await subscribe(reader.id, channelId, feedOnly)
        const failing = await notify(channelId)
        await prisma.notification.update({ where: { id: failing }, data: { createdAt: new Date(Date.now() - 1000) } })
        const next = await notify(channelId)
        const dispatch = jest.spyOn(notificationMethodOperations.dispatchFeed, 'internalCall')
            .mockRejectedValueOnce(new Error('Failed'))

        await expect(dispatchNextFeedNotification()).rejects.toThrow('Failed')
        dispatch.mockRestore()
        await dispatchNextFeedNotification()
        expect(await dispatchNextFeedNotification()).toBe(false)
        expect(await feedIds(reader.id)).toEqual([next])

        await prisma.notification.update({
            where: { id: failing },
            data: { feedDispatchStartedAt: new Date(Date.now() - 6 * 60 * 1000) },
        })
        await dispatchNextFeedNotification()
        expect(await feedIds(reader.id)).toEqual([next, failing])
    })

    test('puts it there once, also when two are at it at the same time and one comes after', async () => {
        await subscribe(reader.id, channelId, feedOnly)
        const id = await notify(channelId)

        await Promise.all([dispatchNextFeedNotification(), dispatchNextFeedNotification()])
        await markAsSeen(reader, [id])
        await notificationMethodOperations.dispatchFeed.internalCall({ params: { notificationId: id } })

        const items = await prisma.feedItem.findMany({ where: { notificationId: id } })
        expect(items).toMatchObject([{ userId: reader.id, notificationId: id, seenAt: expect.any(Date) }])
    })

    test('brings no old notifications once the channel comes to offer the feed', async () => {
        await subscribe(reader.id, channelId, feedOnly)
        await prisma.notificationChannel.update({
            where: { id: channelId },
            data: { availableMethods: { update: { feed: false } } },
        })
        await notify(channelId)
        await dispatchNextFeedNotification()

        await prisma.notificationChannel.update({
            where: { id: channelId },
            data: { availableMethods: { update: { feed: true } } },
        })
        const later = await notify(channelId)
        await dispatchNextFeedNotification()

        expect(await dispatchNextFeedNotification()).toBe(false)
        expect(await feedIds(reader.id)).toEqual([later])
    })

    test('puts nothing of the chat in a feed, though the user has the feed on for everything', async () => {
        const root = await rootNotificationChannel.read.internalCall({})
        await subscribe(reader.id, root.id, feedOnly)
        const direct = await chatDirectAndGroupNotificationChannel.read.internalCall({})
        const space = await createChatSpace({ name: 'test-feed-space' })
        spaceIds.push(space.id)

        for (const id of [direct.id, space.mentionsNotificationChannelId, space.allNotificationChannelId]) {
            await notify(id, [reader.id])
            expect(await dispatchNextFeedNotification()).toBe(true)
        }
        expect(await feedIds(reader.id)).toEqual([])

        const sent = await notify(root.id)
        await dispatchNextFeedNotification()
        expect(await feedIds(reader.id)).toEqual([sent])
    })
})

describe('a feed', () => {
    test('is read a page at a time, newest first, with the name of its user in the texts', async () => {
        const [first, second, third] = [await give(reader.id), await give(reader.id), await give(reader.id)]
        await give(other.id)

        const page = await readPage(reader, reader.id, { pageSize: 2, page: 0, cursor: null })
        expect(page.map(item => item.notificationId)).toEqual([third, second])
        expect(page[0]).toMatchObject({
            seenAt: null,
            notification: {
                title: 'test-feed Testine',
                message: 'Hei Testine Testesen',
                channel: { name: 'test-feed-channel' },
            },
        })
        const next = await readPage(reader, reader.id, { pageSize: 2, page: 1, cursor: { notificationId: second } })
        expect(next.map(item => item.notificationId)).toEqual([first])
    })

    test('is for its user alone, also from an administrator of the notifications', async () => {
        const id = await give(reader.id)
        const refused = new Smorekopp('UNAUTHORIZED')

        await expect(readPage(other, reader.id)).rejects.toThrow(refused)
        await expect(feedOperations.readUnseen({
            params: { userId: reader.id }, session: sessionOf(other),
        })).rejects.toThrow(refused)
        await expect(feedOperations.markAsSeen({
            params: { userId: reader.id },
            data: { notificationIds: [id] },
            session: sessionOf(other),
        })).rejects.toThrow(refused)
        await expect(feedOperations.archive({
            params: { userId: reader.id, notificationId: id },
            session: sessionOf(other),
        })).rejects.toThrow(refused)
    })

    test('has marked as seen what its user has seen, and no one else\'s', async () => {
        const [seen, unseen] = [await give(reader.id, other.id), await give(reader.id)]
        const ofOther = await give(other.id)

        await markAsSeen(reader, [seen, ofOther])
        const [, first] = await readPage(reader, reader.id)
        expect(first).toMatchObject({ notificationId: seen, seenAt: expect.any(Date) })
        await markAsSeen(reader, [seen])

        const [newest, oldest] = await readPage(reader, reader.id)
        expect(newest).toMatchObject({ notificationId: unseen, seenAt: null })
        expect(oldest).toEqual(first)
        expect((await readPage(other, other.id)).map(item => item.seenAt)).toEqual([null, null])
    })

    test('gives the three newest of the unseen, with the name of its user in the texts, and the count of all', async () => {
        const [first, second, third] = [await give(reader.id), await give(reader.id), await give(reader.id)]
        const [seen, archived, newest] = [await give(reader.id), await give(reader.id), await give(reader.id)]
        await give(other.id)
        await markAsSeen(reader, [seen])
        await archive(reader, archived)

        const unseen = await readUnseen(reader)
        expect(unseen.count).toBe(4)
        expect(unseen.newest.map(item => item.notificationId)).toEqual([newest, third, second])
        expect(unseen.newest[0].notification).toMatchObject({ title: 'test-feed Testine', message: 'Hei Testine Testesen' })

        await markAsSeen(reader, [first, second, third, newest])
        expect(await readUnseen(reader)).toEqual({ newest: [], count: 0 })
    })

    test('has what its user archives in the list of the archived alone, seen, and leaves everyone else\'s', async () => {
        const [first, second, third] = [await give(reader.id, other.id), await give(reader.id), await give(reader.id)]
        await archive(reader, first)
        await archive(reader, third)
        const archived = await archivedItems(reader.id)

        expect(archived).toMatchObject([
            { notificationId: third, seenAt: expect.any(Date) },
            { notificationId: first, seenAt: expect.any(Date) },
        ])
        expect(await feedIds(reader.id, true)).toEqual([third, first])
        expect(await feedIds(reader.id)).toEqual([second])
        expect(await readPage(other, other.id)).toMatchObject([{ notificationId: first, seenAt: null }])

        await archive(reader, first)
        expect(await archivedItems(reader.id)).toEqual(archived)
    })

    test('keeps when an item was seen once it is archived, and the database takes no archived one unseen', async () => {
        const [id, unseen] = [await give(reader.id), await give(reader.id)]
        await markAsSeen(reader, [id])
        const [, { seenAt }] = await readPage(reader, reader.id)
        await archive(reader, id)

        expect(await archivedItems(reader.id)).toMatchObject([{ notificationId: id, seenAt }])
        await expect(prisma.feedItem.updateMany({
            where: { notificationId: unseen },
            data: { archivedAt: new Date() },
        })).rejects.toThrow('FeedItem_archived_seen_check')
    })
})

async function createUser(username: string): Promise<UserFiltered> {
    return await prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            firstname: 'Testine',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}

async function createChannel(availableMethods: NotificationMethodGeneral) {
    const root = await rootNotificationChannel.read.internalCall({})
    const channel = await manualNotificationChannelOperations.create.internalCall({
        data: {
            name: 'test-feed-channel', description: '', parentId: root.id, availableMethods, visibilityRequirements: [],
        },
    })
    return channel.id
}

async function subscribe(userId: number, toChannelId: number, methods: NotificationMethodGeneral) {
    await notificationSubscriptionOperations.update.internalCall({
        params: { userId, channelId: toChannelId },
        data: { ...methods, includeChildren: false },
    })
}

async function notify(inChannelId: number, userIds: number[] = []) {
    const { id } = await prisma.notification.create({
        data: {
            channelId: inChannelId,
            title: 'test-feed %n',
            message: 'Hei %N',
            usersTargeted: { connect: userIds.map(userId => ({ id: userId })) },
        },
    })
    return id
}

/** A notification in the feed of each of the users. */
async function give(...userIds: number[]) {
    const id = await notify(channelId)
    await prisma.feedItem.createMany({ data: userIds.map(userId => ({ userId, notificationId: id })) })
    return id
}

function readPage(user: UserFiltered, userId: number, page: FeedPage = { pageSize: 10, page: 0, cursor: null }) {
    return feedOperations.readPage({
        params: { paging: { page, details: { userId, archived: false } } }, session: sessionOf(user),
    })
}

function readUnseen(user: UserFiltered) {
    return feedOperations.readUnseen({ params: { userId: user.id }, session: sessionOf(user) })
}

async function feedIds(userId: number, archived = false) {
    const items = await feedOperations.readPage.internalCall({
        params: { paging: { page: { pageSize: 10, page: 0, cursor: null }, details: { userId, archived } } },
    })
    return items.map(item => item.notificationId)
}

function archivedItems(userId: number) {
    return prisma.feedItem.findMany({ where: { userId, archivedAt: { not: null } }, orderBy: { notificationId: 'desc' } })
}

async function archive(user: UserFiltered, notificationId: number) {
    await feedOperations.archive({ params: { userId: user.id, notificationId }, session: sessionOf(user) })
}

async function markAsSeen(user: UserFiltered, notificationIds: number[]) {
    await feedOperations.markAsSeen({
        params: { userId: user.id }, data: { notificationIds }, session: sessionOf(user),
    })
}

function sessionOf(user: UserFiltered) {
    return testSession({ user, permissions: ['NOTIFICATION_ADMIN'] })
}
