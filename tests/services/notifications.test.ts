import { setQuotaRequirements } from 'tests/eventSetup'
import logger from '@/lib/logger'
import { prisma } from '@/prisma-pn-client-instance'
import { notificationMethodOperations } from '@/services/notifications/methods/operations'
import {
    notificationDispatchIncluder,
    readChannelChainIds,
    recipientsWhere,
} from '@/services/notifications/methods/recipients'
import { readChannelAccess } from '@/services/notifications/channels/access'
import { mailSending } from '@/services/mail/send/constants'
import { dispatchNext } from '@/services/notifications/methods/dispatchQueue'
import { buildWeeklyDigestText } from '@/services/notifications/methods/dispatchWeekly'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { eventOperations } from '@/services/events/operations'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { activeMembersOf } from 'tests/utils'
import { sendThrough, startFakeMailServer } from 'tests/fakeMailServer'
import { createTestUser, readRootChannelId, subscribe, withClockAhead } from 'tests/notificationSetup'
import webPush from 'web-push'
import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { NotificationMethods } from '@/services/notifications/types'
import type { Permission } from '@/prisma-generated-pn-types'

const testGroupIds: number[] = []
const testVisibilityIds: number[] = []
const testEventIds: number[] = []

afterEach(async () => {
    await prisma.weeklyMailOutboxEntry.deleteMany()
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-' } } })
    await Promise.all(testEventIds.map(id => eventOperations.destroy.internalCall({ params: { id } })))
    testEventIds.length = 0
    await prisma.visibility.deleteMany({ where: { id: { in: testVisibilityIds } } })
    await prisma.membership.deleteMany({ where: { user: { username: { startsWith: 'test-' } } } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-' } } })
    await prisma.group.deleteMany({ where: { id: { in: testGroupIds } } })
    testGroupIds.length = 0
    testVisibilityIds.length = 0
})

async function createTestNotification(data: {
    channelId: number,
    title: string,
    targetUserIds?: number[],
    visibilityId?: number,
    permission?: Permission,
    canRegisterForEventId?: number,
    createdAt?: Date,
}) {
    return await prisma.notification.create({
        data: {
            channelId: data.channelId,
            title: data.title,
            message: 'A message for the digest.',
            createdAt: data.createdAt,
            usersTargeted: data.targetUserIds
                ? { connect: data.targetUserIds.map(userId => ({ id: userId })) }
                : undefined,
            visibilityId: data.visibilityId,
            permission: data.permission,
            canRegisterForEventId: data.canRegisterForEventId,
        },
        include: notificationDispatchIncluder,
    })
}

async function resolveRecipientIds(notificationId: number, method: NotificationMethods): Promise<number[]> {
    const notification = await prisma.notification.findUniqueOrThrow({
        where: { id: notificationId },
        include: notificationDispatchIncluder,
    })
    const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
    const chainIds = await readChannelChainIds(prisma, notification.channelId)
    const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
    const recipients = await prisma.user.findMany({
        where: recipientsWhere(notification, method, defaultPermissions, chainIds, access),
        select: { id: true },
    })
    return recipients.map(user => user.id).sort()
}

describe('notification recipient resolution', () => {
    test('only subscribers with the method enabled receive', async () => {
        const channelId = await readRootChannelId()
        const bothMethods = await createTestUser('test-recipient-both')
        const emailOnly = await createTestUser('test-recipient-email-only')
        await createTestUser('test-recipient-unsubscribed')
        await subscribe(bothMethods.id, channelId, { email: true, emailWeekly: true })
        await subscribe(emailOnly.id, channelId, { email: true, emailWeekly: false })

        const notification = await createTestNotification({ channelId, title: 'test-methods' })

        expect(await resolveRecipientIds(notification.id, 'email'))
            .toEqual([bothMethods.id, emailOnly.id].sort())
        expect(await resolveRecipientIds(notification.id, 'emailWeekly'))
            .toEqual([bothMethods.id])
    })

    test('a push goes to the browsers of those who chose pushes, and not of those who chose mail', async () => {
        const channelId = await readRootChannelId()
        for (const [username, methods] of [
            ['test-by-push', { push: true }],
            ['test-by-mail', { email: true }],
        ] as const) {
            const { id: userId } = await createTestUser(username)
            await subscribe(userId, channelId, methods)
            await prisma.browserPushSubscription.create({
                data: {
                    userId, pushServiceUrl: `https://push.example.com/${username}`, publicKey: 'key', authSecret: 'secret',
                },
            })
        }
        const pushes = jest.spyOn(webPush, 'sendNotification').mockResolvedValue({ statusCode: 201, body: '', headers: {} })
        const { id } = await createTestNotification({ channelId, title: 'test-push' })

        expect(await notificationMethodOperations.dispatchPush.internalCall({ params: { notificationId: id } }))
            .toEqual({ state: 'OVER', reached: 1 })
        expect(pushes.mock.calls.map(([{ endpoint }]) => endpoint)).toEqual(['https://push.example.com/test-by-push'])
        pushes.mockRestore()
    })

    test('targeted users intersect with subscribers', async () => {
        const channelId = await readRootChannelId()
        const targeted = await createTestUser('test-target-subscribed')
        const notTargeted = await createTestUser('test-target-not-targeted')
        const targetedButUnsubscribed = await createTestUser('test-target-unsubscribed')
        await subscribe(targeted.id, channelId, { email: true, emailWeekly: true })
        await subscribe(notTargeted.id, channelId, { email: true, emailWeekly: true })

        const notification = await createTestNotification({
            channelId,
            title: 'test-targeted',
            targetUserIds: [targeted.id, targetedButUnsubscribed.id],
        })

        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([targeted.id])
    })

    test('visibility is evaluated against current memberships', async () => {
        const channelId = await readRootChannelId()
        const member = await createTestUser('test-visibility-member')
        const outsider = await createTestUser('test-visibility-outsider')
        await subscribe(member.id, channelId, { email: true, emailWeekly: true })
        await subscribe(outsider.id, channelId, { email: true, emailWeekly: true })

        const { order } = await omegaOrderOperations.readCurrent.internalCall({})
        const group = await prisma.group.create({ data: { groupType: 'MANUAL_GROUP', order } })
        testGroupIds.push(group.id)
        await prisma.membership.create({
            data: { userId: member.id, groupId: group.id, admin: false, active: true, order },
        })

        const visibility = await prisma.visibility.create({
            data: {
                requirements: {
                    create: [{
                        conditions: {
                            create: [activeMembersOf(group.id)],
                        },
                    }],
                },
            },
        })
        testVisibilityIds.push(visibility.id)

        const notification = await createTestNotification({
            channelId,
            title: 'test-visibility',
            visibilityId: visibility.id,
        })

        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([member.id])

        // The outsider joins the group after the notification was created - since recipients are
        // resolved at dispatch time, they are now included.
        await prisma.membership.create({
            data: { userId: outsider.id, groupId: group.id, admin: false, active: true, order },
        })
        expect(await resolveRecipientIds(notification.id, 'email'))
            .toEqual([member.id, outsider.id].sort())
    })

    test('who can register for an event is resolved against its quotas when dispatched', async () => {
        const channelId = await readRootChannelId()
        const member = await createTestUser('test-register-member')
        const outsider = await createTestUser('test-register-outsider')
        await subscribe(member.id, channelId, { email: true, emailWeekly: true })
        await subscribe(outsider.id, channelId, { email: true, emailWeekly: true })

        const { order } = await omegaOrderOperations.readCurrent.internalCall({})
        const group = await prisma.group.create({ data: { groupType: 'MANUAL_GROUP', order } })
        testGroupIds.push(group.id)
        await prisma.membership.create({
            data: { userId: member.id, groupId: group.id, admin: false, active: true, order },
        })

        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'test-event',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 24 * 60 * 60 * 1000),
                eventEnd: new Date(Date.now() + 26 * 60 * 60 * 1000),
                canBeViewedBy: 'ALL',
                takesRegistration: false,
                waitingList: false,
                allowRegistrationInMultipleVariants: false,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        testEventIds.push(event.id)
        const notification = await createTestNotification({
            channelId,
            title: 'test-can-register',
            canRegisterForEventId: event.id,
        })

        // Open to all and without registration: everyone subscribed.
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([member.id, outsider.id].sort())

        // A quota for the group alone, added after the notification was created, narrows it to the member.
        const variant = await eventVariantOperations.internal.create.internalCall({
            params: { eventId: event.id },
            data: {
                name: 'Påmelding',
                registrationStart: new Date(),
                registrationEnd: new Date(Date.now() + 60 * 60 * 1000),
            },
        })
        const quota = await eventQuotaOperations.internal.create.internalCall({
            params: { variantId: variant.id },
            data: {
                name: 'Gruppa',
                places: 5,
                visibilityRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([member.id])

        // Opening the quota to everyone brings the outsider back.
        await setQuotaRequirements(quota.id, [])
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([member.id, outsider.id].sort())

        // A quota for the group beside it takes no one away.
        await eventQuotaOperations.internal.create.internalCall({
            params: { variantId: variant.id },
            data: {
                name: 'Bare gruppa',
                places: 5,
                visibilityRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([member.id, outsider.id].sort())
    })

    test('a permission is held through an active membership of a group holding it, or as a default', async () => {
        const channelId = await readRootChannelId()
        const holder = await createTestUser('test-permission-holder')
        const formerHolder = await createTestUser('test-permission-former')
        const outsider = await createTestUser('test-permission-outsider')
        await Promise.all([holder, formerHolder, outsider].map(user =>
            subscribe(user.id, channelId, { email: true, emailWeekly: true })
        ))

        const { order } = await omegaOrderOperations.readCurrent.internalCall({})
        const group = await prisma.group.create({
            data: { groupType: 'MANUAL_GROUP', order, permissions: { create: [{ permission: 'OMBUL_USE' }] } },
        })
        testGroupIds.push(group.id)
        await prisma.membership.create({
            data: { userId: holder.id, groupId: group.id, admin: false, active: true, order },
        })
        await prisma.membership.create({
            data: { userId: formerHolder.id, groupId: group.id, admin: false, active: false, order: order - 1 },
        })
        await prisma.defaultPermission.deleteMany({ where: { permission: 'OMBUL_USE' } })

        const notification = await createTestNotification({
            channelId,
            title: 'test-permission',
            permission: 'OMBUL_USE',
        })

        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([holder.id])

        await prisma.defaultPermission.create({ data: { permission: 'OMBUL_USE' } })
        expect(await resolveRecipientIds(notification.id, 'email'))
            .toEqual([holder.id, formerHolder.id, outsider.id].sort())
        await prisma.defaultPermission.delete({ where: { permission: 'OMBUL_USE' } })
    })
})

describe('subscriptions resolve through the channels above', () => {
    let childId: number
    let grandchildId: number

    beforeAll(async () => {
        const rootId = await readRootChannelId()
        const noWeekly = { email: true, emailWeekly: false, push: true, feed: false }
        const child = await manualNotificationChannelOperations.create.internalCall({
            data: {
                visibilityRequirements: [],
                name: 'test-inherit-child',
                description: '',
                parentId: rootId,
                availableMethods: noWeekly,
            },
        })
        const grandchild = await manualNotificationChannelOperations.create.internalCall({
            data: {
                visibilityRequirements: [],
                name: 'test-inherit-grandchild',
                description: '',
                parentId: child.id,
                availableMethods: noWeekly,
            },
        })
        childId = child.id
        grandchildId = grandchild.id
    })

    afterAll(async () => {
        await manualNotificationChannelOperations.destroy.internalCall({ params: { id: grandchildId } })
        await manualNotificationChannelOperations.destroy.internalCall({ params: { id: childId } })
    })

    test('a subscriber of the root receives in a channel two levels down without a row for it', async () => {
        const rootId = await readRootChannelId()
        const subscriber = await createTestUser('test-inherit-root')
        await createTestUser('test-inherit-nobody')
        await subscribe(subscriber.id, rootId, { email: true })

        const notification = await createTestNotification({ channelId: grandchildId, title: 'test-inherited' })
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([subscriber.id])
        expect(await prisma.notificationSubscription.count({ where: { channelId: grandchildId } })).toBe(0)
    })

    test('the nearest row decides: off below on, and on below off', async () => {
        const rootId = await readRootChannelId()
        const optedOut = await createTestUser('test-inherit-opted-out')
        const optedIn = await createTestUser('test-inherit-opted-in')
        await subscribe(optedOut.id, rootId, { email: true })
        await subscribe(optedOut.id, childId, { email: false })
        await subscribe(optedIn.id, rootId, { email: false })
        await subscribe(optedIn.id, childId, { email: true })

        const notification = await createTestNotification({ channelId: grandchildId, title: 'test-nearest' })
        expect(await resolveRecipientIds(notification.id, 'email')).toEqual([optedIn.id])
    })

    test('a method the channel does not offer is not inherited, in the resolved read either', async () => {
        const rootId = await readRootChannelId()
        const subscriber = await createTestUser('test-inherit-weekly')
        await subscribe(subscriber.id, rootId, { email: true, emailWeekly: true })

        const notification = await createTestNotification({ channelId: childId, title: 'test-not-offered' })
        expect(await resolveRecipientIds(notification.id, 'emailWeekly')).toEqual([])

        const resolved = await notificationSubscriptionOperations.read.internalCall({
            params: { userId: subscriber.id, channelIds: [rootId, childId] },
        })
        expect(resolved.find(subscription => subscription.channelId === childId)).toEqual({
            channelId: childId,
            explicit: false,
            hasAccess: true,
            methods: { email: true, emailWeekly: false, push: false, feed: false },
        })
        expect(resolved.find(subscription => subscription.channelId === rootId)?.explicit).toBe(true)
    })
})

describe('weekly outbox materialization', () => {
    test('covers only notifications from before the cutoff and marks them dispatched', async () => {
        const channelId = await readRootChannelId()
        const user = await createTestUser('test-outbox-user')
        await subscribe(user.id, channelId, { email: false, emailWeekly: true })

        const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        const oldNotification = await createTestNotification({
            channelId,
            title: 'test-outbox-old',
            createdAt: lastWeek,
        })
        const newNotification = await createTestNotification({ channelId, title: 'test-outbox-new' })

        const cutoff = new Date(Date.now() - 60 * 1000)
        const result = await notificationMethodOperations.materializeWeeklyOutbox.internalCall({
            params: { before: cutoff },
        })

        expect(result).toEqual({ notifications: 1, entries: 1 })
        const entries = await prisma.weeklyMailOutboxEntry.findMany()
        expect(entries).toHaveLength(1)
        expect(entries[0].userId).toBe(user.id)
        expect(entries[0].notificationId).toBe(oldNotification.id)

        const marked = await prisma.notification.findUniqueOrThrow({ where: { id: oldNotification.id } })
        expect(marked.emailWeeklyDispatchedAt).not.toBeNull()
        const unmarked = await prisma.notification.findUniqueOrThrow({ where: { id: newNotification.id } })
        expect(unmarked.emailWeeklyDispatchedAt).toBeNull()

        // Materializing again finds nothing new - the marking is what makes it idempotent.
        const secondResult = await notificationMethodOperations.materializeWeeklyOutbox.internalCall({
            params: { before: cutoff },
        })
        expect(secondResult).toEqual({ notifications: 0, entries: 0 })
        expect(await prisma.weeklyMailOutboxEntry.count()).toBe(1)
    })
})

describe('mails the mail server does not take', () => {
    let server: Awaited<ReturnType<typeof startFakeMailServer>>
    let sending: ReturnType<typeof sendThrough>
    /** How many more mails the server takes before it answers the others to try again later. */
    let places = Infinity

    beforeAll(async () => {
        const refusals: Record<string, string> = {
            'test-refused@test.test': '550 no such address',
            'test-later@test.test': '451 try again later',
        }
        server = await startFakeMailServer({
            refusal: address => refusals[address] ?? (places-- > 0 ? undefined : '451 too many'),
            isLostAt: (stage, address) => address.startsWith(`test-lost-at-${stage.toLowerCase()}`),
        })
        sending = sendThrough(server)
    })
    afterAll(async () => {
        sending.close()
        await server.stop()
    })

    afterEach(() => {
        server.taken.length = 0
        server.tried.length = 0
        places = Infinity
    })

    async function dispatch(usernames: string[], ageMinutes = 0) {
        const channelId = await readRootChannelId()
        for (const username of usernames) {
            await subscribe((await createTestUser(username)).id, channelId, { email: true })
        }
        const createdAt = new Date(Date.now() - ageMinutes * 60 * 1000)
        const { id } = await createTestNotification({ channelId, title: 'test-mail', createdAt })
        return dispatchAgain(id)
    }

    async function dispatchAgain(id: number) {
        const outcome = await notificationMethodOperations.dispatchEmail.internalCall({ params: { notificationId: id } })
        const { emailDispatchedAt } = await prisma.notification.findUniqueOrThrow({ where: { id } })
        return { id, outcome, dispatched: emailDispatchedAt !== null }
    }

    async function queueDigest(username: string, notificationId: number) {
        const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { username }, select: { id: true } })
        await prisma.weeklyMailOutboxEntry.create({ data: { userId, notificationId } })
        return userId
    }

    test('a notification is dispatched though the mail to one of several is refused', async () => {
        const { outcome, dispatched } = await dispatch(['test-refused', 'test-taken'])

        expect(outcome).toEqual({ state: 'OVER', reached: 1 })
        expect(server.taken).toEqual(['test-taken@test.test'])
        expect(dispatched).toBe(true)
    })

    const three = ['test-one', 'test-other', 'test-third']

    test.each([1, 2])('a notification taken for %i of three is tried until taken for each, once', async takenAtFirst => {
        places = takenAtFirst
        const { id, dispatched } = await dispatch(three)
        expect(dispatched).toBe(false)
        const nothingNew = { outcome: { state: 'SOME_OUT', reached: 0 }, dispatched: false }
        expect(await dispatchAgain(id)).toMatchObject(nothingNew)
        expect(await dispatchAgain(id)).toMatchObject(nothingNew)
        expect(server.taken).toHaveLength(takenAtFirst)

        places = Infinity
        expect(await dispatchAgain(id)).toMatchObject({ dispatched: true })
        expect(server.taken.toSorted()).toEqual(three.map(username => `${username}@test.test`))
    })

    test.each([
        'test-later', 'test-lost-at-rcpt', 'test-lost-at-message',
    ])('one who is left (%s) is given up a day after the server took others, and the log is told twice', async left => {
        const lines = [jest.spyOn(logger, 'warn'), jest.spyOn(logger, 'error')]
        const { id } = await dispatch([left, 'test-taken'], 25 * 60)
        const dispatchAfter = (hours: number) => withClockAhead(hours, () => dispatchAgain(id))

        expect(await dispatchAfter(1)).toMatchObject({ dispatched: false })
        expect(await dispatchAfter(23)).toMatchObject({ dispatched: false })
        expect(await dispatchAfter(25)).toMatchObject({ dispatched: true })
        // The one it was taken for is not sent it again.
        expect(server.taken).toEqual(['test-taken@test.test'])
        expect(server.tried.filter(address => address.startsWith(left))).toHaveLength(4 + (left === 'test-later' ? 3 : 0))
        expect(lines.flatMap(line => line.mock.calls)).toHaveLength(2)
        lines.forEach(line => line.mockRestore())
    })

    test.each([
        {
            to: ['test-taken', 'test-refused', 'test-later', 'test-lost-at-rcpt'],
            left: 'The mail server took 1 of 4 mails of notification N, and 2 are tried again',
        },
        {
            to: ['test-refused', 'test-later'],
            left: 'The mail server took 0 of 2 mails of notification N, and 2 are tried again',
        },
    ])('the log is told how many of $to.length mails are taken, left and given up, and why', async ({ to, left }) => {
        const lines = [jest.spyOn(logger, 'warn'), jest.spyOn(logger, 'error')]
        const { id } = await dispatch(to)
        await withClockAhead(25, () => dispatchAgain(id))

        const reason = { error: expect.objectContaining({ message: expect.stringMatching(/451|closed/) }) }
        expect(lines.flatMap(line => line.mock.calls).filter(call => JSON.stringify(call).includes('mails of notification')))
            .toEqual([
                [left.replace('N', String(id)), reason],
                [`Gave up 2 mails of notification ${id}, which the mail server never took`, reason],
            ])
        lines.forEach(line => line.mockRestore())
    })

    test('a notification the server is always lost with is given up a day after it was first lost', async () => {
        const { id, dispatched } = await dispatch(['test-lost-at-message'], 25 * 60)
        expect(dispatched).toBe(false)

        expect(await withClockAhead(25, () => dispatchAgain(id))).toMatchObject({ dispatched: true })
    })

    test('those the server is always lost at do not stand before the others at the next try', async () => {
        const lost = Array.from({ length: mailSending.bulk.connections }, (_, index) => `test-lost-at-rcpt${index}`)
        const { id } = await dispatch(['test-lost-at-message', ...lost, ...three])
        expect(server.taken).toEqual([])

        await dispatchAgain(id)
        expect(server.taken.toSorted()).toEqual(three.map(username => `${username}@test.test`))
    })

    test('a notification none was taken of asks first those it did not ask, though the first are always lost', async () => {
        // As many as are asked before the server counts as away: the last is on its way as that is found.
        const lost = Array.from({ length: mailSending.bulk.connections * 2 - 1 }, (_, index) => `test-lost-at-rcpt${index}`)
        const { id, outcome } = await dispatch([...lost, 'test-behind'])
        expect(outcome).toEqual({ state: 'NONE_OUT', reached: 0 })
        expect(server.tried.toSorted()).toEqual(lost.map(username => `${username}@test.test`))

        await dispatchAgain(id)
        expect(server.taken).toEqual(['test-behind@test.test'])
    })

    test('a notification none was taken of is tried again for one refused, and for a new subscriber', async () => {
        const { id, outcome } = await dispatch(['test-refused', 'test-later'])
        expect(outcome).toEqual({ state: 'NONE_OUT', reached: 0 })
        server.tried.length = 0

        await subscribe((await createTestUser('test-new')).id, await readRootChannelId(), { email: true })
        await dispatchAgain(id)
        expect(new Set(server.tried))
            .toEqual(new Set(['test-refused@test.test', 'test-later@test.test', 'test-new@test.test']))
        expect(server.taken).toEqual(['test-new@test.test'])
    })

    test('each try the server takes none of the mails at is one line in the log, an error', async () => {
        const lines = [jest.spyOn(logger, 'warn'), jest.spyOn(logger, 'error')]
        const { id } = await dispatch(['test-later'])
        await dispatchAgain(id)

        const [warnings, errors] = lines.map(line => line.mock.calls)
        expect(warnings).toEqual([])
        const line = [
            `The mail server took 0 of 1 mails of notification ${id}, and 1 are tried again`,
            { error: expect.objectContaining({ message: expect.stringContaining('451') }) },
        ]
        expect(errors).toEqual([line, line])
        lines.forEach(spy => spy.mockRestore())
    })

    test('the log is told how many a dispatch reached, and nothing of a try that reached no one new', async () => {
        const info = jest.spyOn(logger, 'info')
        const channelId = await readRootChannelId()
        await subscribe((await createTestUser('test-taken')).id, channelId, { email: true })
        await subscribe((await createTestUser('test-later')).id, channelId, { email: true })
        const { id } = await createTestNotification({ channelId, title: 'test-log' })

        expect(await dispatchNext('email')).toBe(true)
        expect(await withClockAhead(0.1, () => dispatchNext('email'))).toBe(true)
        expect(info.mock.calls)
            .toEqual([[`Notification worker dispatched notification ${id} by email, and reached 1`]])
        info.mockRestore()
    })

    test('nothing is remembered of a notification once it is done', async () => {
        places = 1
        const { id } = await dispatch(three)
        places = Infinity
        expect(await dispatchAgain(id)).toMatchObject({ dispatched: true })
        server.taken.length = 0

        await dispatchAgain(id)
        expect(server.taken).toHaveLength(three.length)
    })

    test('a notification none was taken of twice is then taken for each, once', async () => {
        places = 0
        const { id, outcome } = await dispatch(three)
        expect(outcome).toEqual({ state: 'NONE_OUT', reached: 0 })
        expect(await dispatchAgain(id)).toMatchObject({ outcome: { state: 'NONE_OUT', reached: 0 } })

        places = Infinity
        expect(await dispatchAgain(id)).toMatchObject({ dispatched: true })
        expect(server.taken.toSorted()).toEqual(three.map(username => `${username}@test.test`))
    })

    test.each([
        { username: 'test-refused', ageHours: 23, dispatched: false },
        { username: 'test-later', ageHours: 23, dispatched: false },
        { username: 'test-refused', ageHours: 25, dispatched: true },
        { username: 'test-later', ageHours: 25, dispatched: true },
    ])('a notification $ageHours hours old, of which no mail is taken ($username), is dispatched: $dispatched', async (
        { username, ageHours, dispatched }
    ) => {
        const result = await dispatch([username], ageHours * 60)

        expect(result.outcome).toEqual({ state: dispatched ? 'OVER' : 'NONE_OUT', reached: 0 })
        expect(result.dispatched).toBe(dispatched)
    })

    test('a weekly digest refused for good is let go, and one refused for now is kept', async () => {
        const { id } = await dispatch(['test-refused', 'test-later'])
        await queueDigest('test-refused', id)
        const userId = await queueDigest('test-later', id)

        expect(await notificationMethodOperations.sendWeeklyMail.internalCall({})).toEqual({ digests: 0, failed: 1 })
        expect(await prisma.weeklyMailOutboxEntry.findMany({ select: { userId: true } })).toEqual([{ userId }])
    })

    test.each([
        'test-later', 'test-lost-at-message',
    ])('a weekly digest not taken yet (%s) is tried again after an hour and not before, for three days', async username => {
        const { id } = await dispatch([username])
        const userId = await queueDigest(username, id)
        server.tried.length = 0
        const errors = jest.spyOn(logger, 'error')
        const runAfter = async (hours: number) => {
            await withClockAhead(hours, () => notificationMethodOperations.sendWeeklyMail.internalCall({}))
            return { tried: server.tried.length, kept: await prisma.weeklyMailOutboxEntry.count() }
        }

        expect(await runAfter(0)).toEqual({ tried: 1, kept: 1 })
        expect(await runAfter(0.9)).toEqual({ tried: 1, kept: 1 })
        expect(await runAfter(1.1)).toEqual({ tried: 2, kept: 1 })
        expect(await runAfter(71)).toEqual({ tried: 3, kept: 1 })
        const givenUp = expect.stringContaining(`Gave up the weekly digest of user ${userId}, which`)
        expect(errors).not.toHaveBeenCalledWith(givenUp)
        expect(await runAfter(73)).toEqual({ tried: 4, kept: 0 })
        expect(errors).toHaveBeenCalledWith(givenUp)
        errors.mockRestore()
    })

    test('a weekly digest refused for now is given up by the age of the newest it holds', async () => {
        const { id: older } = await dispatch(['test-later'])
        const { id: newer } = await dispatch([])
        const userId = await queueDigest('test-later', older)
        await queueDigest('test-later', newer)
        const queuedDaysAgo = (notificationId: number, days: number) => prisma.weeklyMailOutboxEntry.updateMany({
            where: { notificationId },
            data: { createdAt: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
        })
        await queuedDaysAgo(older, 8)

        await notificationMethodOperations.sendWeeklyMail.internalCall({})
        expect(await prisma.weeklyMailOutboxEntry.count({ where: { userId } })).toBe(2)
    })

    test('weekly digests the server is always lost at do not stand before the others at the next run', async () => {
        const lost = Array.from({ length: mailSending.bulk.connections }, (_, index) => `test-lost-at-rcpt${index}`)
        const { id } = await dispatch([...lost, 'test-taken'])
        for (const username of [...lost, 'test-taken']) await queueDigest(username, id)
        server.taken.length = 0

        const run = () => notificationMethodOperations.sendWeeklyMail.internalCall({})
        expect(await run()).toEqual({ digests: 0, failed: mailSending.bulk.connections })
        expect(await run()).toEqual({ digests: 1, failed: 0 })
        expect(server.taken).toEqual(['test-taken@test.test'])
    }, 30_000)

    test('a run of the weekly digests ends once it has gone on for long enough, and the next takes the rest', async () => {
        const many = Array.from({ length: mailSending.bulk.connections + 3 }, (_, index) => `test-digest${index}`)
        const { id } = await dispatch(many)
        for (const username of many) await queueDigest(username, id)
        server.tried.length = 0
        const realNow = Date.now
        const now = jest.spyOn(Date, 'now')
            .mockImplementation(() => realNow() + (server.tried.length > 0 ? mailSending.bulk.beginWithinMs : 0))

        const run = () => notificationMethodOperations.sendWeeklyMail.internalCall({})
        expect(await run()).toEqual({ digests: mailSending.bulk.connections, failed: 0 })
        now.mockRestore()
        expect(await run()).toEqual({ digests: 3, failed: 0 })
    }, 30_000)

    test('a notification and a weekly digest are kept to be tried again when the server is away', async () => {
        await server.stop()

        // Also when it is so old that it would be given up if the server had answered.
        const { id, outcome, dispatched } = await dispatch(['test-lost'], 25 * 60)
        expect(outcome).toEqual({ state: 'NONE_OUT', reached: 0 })
        expect(dispatched).toBe(false)

        await queueDigest('test-lost', id)
        expect(await notificationMethodOperations.sendWeeklyMail.internalCall({})).toEqual({ digests: 0, failed: 1 })
        expect(await prisma.weeklyMailOutboxEntry.count()).toBe(1)
    })

    test('of many weekly digests only as many as there are connections are tried when the server is away', async () => {
        await server.stop()
        const usernames = Array.from({ length: mailSending.bulk.connections + 3 }, (_, index) => `test-digest${index}`)
        const { id } = await dispatch(usernames)
        for (const username of usernames) await queueDigest(username, id)

        expect(await notificationMethodOperations.sendWeeklyMail.internalCall({}))
            .toEqual({ digests: 0, failed: mailSending.bulk.connections })
        expect(await prisma.weeklyMailOutboxEntry.count()).toBe(usernames.length)
    }, 30_000)
})

describe('weekly digest text', () => {
    test('contains every notification and replaces special symbols', async () => {
        const channelId = await readRootChannelId()
        const channel = await prisma.notificationChannel.findUniqueOrThrow({ where: { id: channelId } })
        const user = await createTestUser('test-weekly-digest')
        const first = await createTestNotification({ channelId, title: 'test-hello %n' })
        const second = await createTestNotification({ channelId, title: 'test-second' })

        const text = buildWeeklyDigestText(user, [
            { ...first, title: first.title, message: 'Hei %N, her er ukens oppsummering.', channel: { name: channel.name } },
            { ...second, message: 'Nok en varsling til %u.', channel: { name: channel.name } },
        ])

        expect(text).toContain('test-hello Test')
        expect(text).toContain('Hei Test Testesen, her er ukens oppsummering.')
        expect(text).toContain('Nok en varsling til test-weekly-digest.')
        expect(text).toContain(channel.name)
    })
})
