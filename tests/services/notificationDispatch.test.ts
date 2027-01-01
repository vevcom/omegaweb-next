import { prisma } from '@/prisma-pn-client-instance'
import { aliasOperations } from '@/services/mail/alias/operations'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { sendThrough, startFakeMailServer } from 'tests/fakeMailServer'
import { createTestUser, readRootChannelId, subscribe, withClockAhead } from 'tests/notificationSetup'
import { DateTime } from 'luxon'
import { isValidElement } from 'react'
import { z } from 'zod'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { sendNotification } from 'web-push'

const mockPush = jest.fn<typeof sendNotification>()
jest.mock('web-push', () => ({
    ...jest.requireActual<object>('web-push'),
    sendNotification: (...pushed: Parameters<typeof sendNotification>) => mockPush(...pushed),
}))

const pushAccepted = { statusCode: 201, body: '', headers: {} }
const minutes = 1 / 60
const digestSubject = 'Ukentlig oppsummering fra Omegas nettsider'

let server: Awaited<ReturnType<typeof startFakeMailServer>>
let sending: ReturnType<typeof sendThrough>
let refusals: Record<string, string> = {}
let channelId: number
let worker: Awaited<ReturnType<typeof startWorker>>
/** One tick of each notification worker, which are all that dispatch. */
const tick = async () => worker.tick()

beforeAll(async () => {
    worker = await startWorker({ vapidPublicKey: 'public', vapidPrivateKey: 'private' })
    server = await startFakeMailServer({
        refusal: address => refusals[address],
        isLostAt: (stage, address) => stage === 'RCPT' && address === 'test-unreached@test.test',
    })
    sending = sendThrough(server)

    await aliasOperations.create.internalCall({
        data: { localPart: 'styret', domain: 'omega.ntnu.no', description: '' },
    })
    const channel = await manualNotificationChannelOperations.create.internalCall({
        data: {
            name: 'Styrets kanal',
            description: '',
            parentId: await readRootChannelId(),
            availableMethods: { email: true, emailWeekly: true, push: true, feed: false },
            visibilityRequirements: [],
        },
    })
    channelId = channel.id
    await prisma.notificationChannel.update({
        where: { id: channelId },
        data: { mailAlias: { connect: { address: 'styret@omega.ntnu.no' } } },
    })
})

afterAll(async () => {
    sending.close()
    await server.stop()
})

beforeEach(() => {
    mockPush.mockReset().mockResolvedValue(pushAccepted)
    worker.render.mockClear()
})

afterEach(async () => {
    refusals = {}
    server.taken.length = 0
    server.tried.length = 0
    server.contents.length = 0
    await prisma.notification.deleteMany()
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-' } } })
})

const done = new Date()
const byEmail = {
    onlyThis: { pushDispatchedAt: done, emailWeeklyDispatchedAt: done },
    claimedAt: (date: Date) => ({ emailDispatchStartedAt: date }),
    overAt: (date: Date) => ({ emailDispatchedAt: date }),
    titlesSent: () => server.contents.map(message => headersOf(message).get('Subject')),
}
const byPush = {
    onlyThis: { emailDispatchedAt: done, emailWeeklyDispatchedAt: done },
    claimedAt: (date: Date) => ({ pushDispatchStartedAt: date }),
    overAt: (date: Date) => ({ pushDispatchedAt: date }),
    titlesSent: () => mockPush.mock.calls.map(([, payload]) => titleOf(String(payload))),
}

describe.each([
    { name: 'mail', method: byEmail },
    { name: 'push', method: byPush },
])('the notifications to be sent by $name', ({ method }) => {
    beforeEach(async () => {
        await createSubscriber('test-subscriber')
    })

    test('are sent one a tick, the oldest first', async () => {
        await notify({ ...method.onlyThis, title: 'newer', createdAt: minutesAgo(1) })
        await notify({ ...method.onlyThis, title: 'older', createdAt: minutesAgo(2) })

        expect(await tick()).toBe(true)
        expect(method.titlesSent()).toEqual(['older'])
        expect(await tick()).toBe(true)
        expect(method.titlesSent()).toEqual(['older', 'newer'])
        expect(await tick()).toBe(false)
        expect(method.titlesSent()).toHaveLength(2)
    })

    test('are left alone while in hand, and sent when they have been that for five minutes', async () => {
        await notify({ ...method.onlyThis, ...method.claimedAt(minutesAgo(4)), title: 'in hand' })

        expect(await tick()).toBe(false)
        expect(method.titlesSent()).toEqual([])

        expect(await withClockAhead(2 * minutes, tick)).toBe(true)
        expect(method.titlesSent()).toEqual(['in hand'])
    })

    test('are not sent once they are over', async () => {
        await notify({
            ...method.onlyThis, ...method.claimedAt(minutesAgo(60)), ...method.overAt(minutesAgo(60)), title: 'over',
        })

        expect(await tick()).toBe(false)
        expect(method.titlesSent()).toEqual([])
    })

    test('are sent once though two workers look at the same time', async () => {
        await notify({ ...method.onlyThis, title: 'once' })

        await Promise.all([tick(), tick()])
        expect(method.titlesSent()).toEqual(['once'])
    })

    test('are those of the channels that offer it', async () => {
        const { id } = await manualNotificationChannelOperations.create.internalCall({
            data: {
                name: 'Bare ukentlig',
                description: '',
                parentId: await readRootChannelId(),
                availableMethods: { email: false, emailWeekly: true, push: false, feed: false },
                visibilityRequirements: [],
            },
        })
        await notify({ ...method.onlyThis, title: 'not offered', channelId: id })

        expect(await tick()).toBe(false)
        expect(await prisma.notification.count({ where: { emailDispatchStartedAt: null, pushDispatchStartedAt: null } }))
            .toBe(1)
        await manualNotificationChannelOperations.destroy.internalCall({ params: { id } })
    })
})

test('a notification older than a day is mailed, and not pushed', async () => {
    await createSubscriber('test-subscriber')
    await notify({ emailWeeklyDispatchedAt: done, title: 'old', createdAt: minutesAgo(25 * 60) })

    await tick()
    expect(byEmail.titlesSent()).toEqual(['old'])
    expect(byPush.titlesSent()).toEqual([])
})

test('a notification waits unpushed while the server has no keys to push with', async () => {
    const withoutKeys = await startWorker({ vapidPublicKey: '', vapidPrivateKey: '' })
    await createSubscriber('test-subscriber')
    const { id } = await notify({ ...byPush.onlyThis, title: 'waiting' })

    expect(await withoutKeys.tick()).toBe(false)
    expect(await prisma.notification.findUniqueOrThrow({ where: { id } }))
        .toMatchObject({ pushDispatchStartedAt: null, pushDispatchedAt: null })
})

describe('one tick of the notification workers', () => {
    let errors: ReturnType<typeof spyOnErrors>
    beforeEach(() => {
        errors = spyOnErrors()
    })
    afterEach(() => errors.mockRestore())

    test('sends by mail and by push, and leaves the digests until there is nothing else to send', async () => {
        await createSubscriber('test-subscriber')
        const { id } = await notify({ emailWeeklyDispatchedAt: done, title: 'both' })
        await queueDigest('test-subscriber', id)

        expect(await tick()).toBe(true)
        expect(byEmail.titlesSent()).toEqual(['both'])
        expect(byPush.titlesSent()).toEqual(['both'])

        expect(await tick()).toBe(false)
        expect(byEmail.titlesSent()).toEqual(['both', digestSubject])
    })

    test('comes straight back when some mails are left, which are tried again five minutes later', async () => {
        await createSubscriber('test-subscriber')
        await createSubscriber('test-later')
        refusals = { 'test-later@test.test': '451 try again later' }
        await notify({ ...byEmail.onlyThis, title: 'some left' })

        expect(await tick()).toBe(true)
        refusals = {}
        expect(await withClockAhead(4 * minutes, tick)).toBe(false)
        expect(server.taken).toEqual(['test-subscriber@test.test'])

        expect(await withClockAhead(6 * minutes, tick)).toBe(true)
        expect(server.taken).toEqual(['test-subscriber@test.test', 'test-later@test.test'])
    })

    test('goes on to the digests and then waits when no mail was taken, which the log is told', async () => {
        await createSubscriber('test-later')
        await createTestUser('test-digest')
        refusals = { 'test-later@test.test': '451 try again later' }
        const { id } = await notify({ ...byEmail.onlyThis, title: 'none taken' })
        await queueDigest('test-digest', id)

        expect(await tick()).toBe(false)
        expect(server.taken).toEqual(['test-digest@test.test'])
        expect(errors).toHaveBeenCalled()
    })

    test('pushes though the mail fails, and tells the log', async () => {
        await createSubscriber('test-subscriber')
        await notify({ emailWeeklyDispatchedAt: done, title: 'both' })
        worker.render.mockRejectedValueOnce(new Error('no mail could be made'))

        expect(await tick()).toBe(true)
        expect(byPush.titlesSent()).toEqual(['both'])
        expect(errors.mock.calls).toContainEqual([
            expect.stringContaining('Notification worker failed'), { error: expect.any(Error) },
        ])
    })

    test('mails though the pushing fails, and tells the log', async () => {
        await createSubscriber('test-subscriber')
        await notify({ emailWeeklyDispatchedAt: done, title: 'both' })
        mockPush.mockImplementationOnce(() => {
            throw new Error('nothing could be pushed')
        })

        expect(await tick()).toBe(true)
        expect(byEmail.titlesSent()).toEqual(['both'])
        expect(errors.mock.calls).toContainEqual([
            expect.stringContaining('Notification worker failed'), { error: expect.any(Error) },
        ])
    })

    test('pushes all there is to push while a mail is held up', async () => {
        await createSubscriber('test-subscriber')
        await notify({ emailWeeklyDispatchedAt: done, title: 'first', createdAt: minutesAgo(2) })
        await notify({ emailWeeklyDispatchedAt: done, title: 'second', createdAt: minutesAgo(1) })
        const mail = heldUp()
        worker.render.mockImplementationOnce(() => mail.arrival)

        const runs = Promise.all(worker.ticks.map(untilIdle))
        await waitUntil(() => worker.render.mock.calls.length > 0 && byPush.titlesSent().length === 2)
        const pushedMeanwhile = byPush.titlesSent()
        mail.arrive('<p>first</p>')
        await runs

        expect(pushedMeanwhile).toEqual(['first', 'second'])
        expect(byEmail.titlesSent()).toEqual(['first', 'second'])
    })

    test('mails no one again when it could not write down that all are mailed, and does so at the next try', async () => {
        await createSubscriber('test-subscriber')
        const { id } = await notify({ ...byEmail.onlyThis, title: 'once' })

        await whileRefused('UPDATE OF "emailDispatchedAt" ON "Notification"', tick)
        expect(errors.mock.calls).toContainEqual([
            expect.stringContaining('Notification worker failed'), { error: expect.any(Error) },
        ])
        expect(byEmail.titlesSent()).toEqual(['once'])

        expect(await withClockAhead(6 * minutes, tick)).toBe(true)
        expect(byEmail.titlesSent()).toEqual(['once'])
        expect((await prisma.notification.findUniqueOrThrow({ where: { id } })).emailDispatchedAt).not.toBeNull()
    })
})

describe('a mail that cannot be made', () => {
    const noMail = new Error('no mail could be made')
    let usernamesFailing: string[] = []
    let restoreRender = () => {}
    let errors: ReturnType<typeof spyOnErrors>
    beforeEach(() => {
        const render = worker.render.getMockImplementation()
        worker.render.mockImplementation(async (element, options) => {
            const isFailing = isValidElement<{ user: { username: string } }>(element)
                && usernamesFailing.includes(element.props.user.username)
            if (isFailing) throw noMail
            return await render?.(element, options) ?? ''
        })
        restoreRender = () => {
            if (render) worker.render.mockImplementation(render)
        }
        errors = spyOnErrors()
    })
    afterEach(() => {
        usernamesFailing = []
        restoreRender()
        errors.mockRestore()
    })

    test('is left out and told to the log, and the others are mailed', async () => {
        const { id: userId } = await createSubscriber('test-unmakeable')
        await createSubscriber('test-subscriber')
        const { id } = await notify({ ...byEmail.onlyThis, title: 'to all but one' })
        usernamesFailing = ['test-unmakeable']

        expect(await tick()).toBe(true)
        expect(server.taken).toEqual(['test-subscriber@test.test'])
        expect(errors.mock.calls).toEqual([
            [`Skipped user ${userId} for notification ${id}, the mail could not be made`, { error: noMail }],
        ])
        expect(await isMailed(id)).toBe(true)
    })

    test('is left out also when it is one of those that are left from a try before', async () => {
        for (const username of ['test-first', 'test-unmakeable', 'test-later']) await createSubscriber(username)
        refusals = { 'test-unmakeable@test.test': '451 try again later', 'test-later@test.test': '451 try again later' }
        const { id } = await notify({ ...byEmail.onlyThis, title: 'two left' })
        await tick()
        expect(server.taken).toEqual(['test-first@test.test'])

        refusals = {}
        usernamesFailing = ['test-unmakeable']
        await withClockAhead(6 * minutes, tick)
        expect(server.taken).toEqual(['test-first@test.test', 'test-later@test.test'])
        expect(await isMailed(id)).toBe(true)
    })

    test('is tried again when the only other one is not valid', async () => {
        for (const username of ['test-unmakeable', 'test-no-address']) await createSubscriber(username)
        await prisma.user.update({ where: { username: 'test-no-address' }, data: { email: 'no address' } })
        const { id } = await notify({ ...byEmail.onlyThis, title: 'none to send' })
        usernamesFailing = ['test-unmakeable']
        await tick()
        expect(await isMailed(id)).toBe(false)

        usernamesFailing = []
        await withClockAhead(6 * minutes, tick)
        expect(server.taken).toEqual(['test-unmakeable@test.test'])
        expect(await isMailed(id)).toBe(true)
    })

    test('is given up with the notification when that is a day old and none can be made, and the log is told', async () => {
        for (const username of ['test-unmakeable', 'test-other']) await createSubscriber(username)
        const { id } = await notify({ ...byEmail.onlyThis, title: 'cannot be made' })
        usernamesFailing = ['test-unmakeable', 'test-other']
        for (const hours of [0, 23.9]) {
            await withClockAhead(hours, tick)
            expect(await isMailed(id)).toBe(false)
        }

        await withClockAhead(24.1, tick)
        expect(await isMailed(id)).toBe(true)
        expect(server.tried).toEqual([])
        expect(errors.mock.calls.at(-1)).toEqual([
            `Gave up the mails of notification ${id}, which could not be made`, { error: noMail },
        ])
    })

    test('is given up a day after the server took the first of the others, however old the notification is', async () => {
        for (const username of ['test-first', 'test-unmakeable']) await createSubscriber(username)
        refusals = { 'test-unmakeable@test.test': '451 try again later' }
        const { id } = await notify({ ...byEmail.onlyThis, title: 'one left', createdAt: minutesAgo(20 * 60) })
        await tick()

        usernamesFailing = ['test-unmakeable']
        await withClockAhead(23.9, tick)
        expect(await isMailed(id)).toBe(false)
        await withClockAhead(24.1, tick)
        expect(await isMailed(id)).toBe(true)
        expect(server.taken).toEqual(['test-first@test.test'])
    })

    async function isMailed(id: number) {
        return (await prisma.notification.findUniqueOrThrow({ where: { id } })).emailDispatchedAt !== null
    }
})

describe('the mail', () => {
    test('of a notification is from the alias of its channel, and tells how to be rid of it', async () => {
        await createSubscriber('test-subscriber')
        await notify({ ...byEmail.onlyThis, title: 'Hei %n', message: 'Til %N.', url: '/events' })
        await tick()

        expect(server.contents).toHaveLength(1)
        const headers = headersOf(server.contents[0])
        expect(headers.get('From')).toBe('styret@omega.ntnu.no')
        expect(headers.get('To')).toBe('test-subscriber@test.test')
        expect(headers.get('Subject')).toBe('Hei Test')
        expect(headers.get('List-Unsubscribe')).toBe(unsubscribeOf('test-subscriber'))
        expect(contentsRendered()).toEqual([{
            user: expect.objectContaining({ username: 'test-subscriber' }),
            channelName: 'Styrets kanal',
            html: expect.stringMatching(/Til Test Testesen\.[^]*href="https:\/\/omega\.ntnu\.no\/events"/),
        }])
    })

    test('of a weekly digest is one from the address no one answers, with all that is queued', async () => {
        await createTestUser('test-digest')
        const first = await notify({ ...byEmail.onlyThis, emailDispatchedAt: done, title: 'Først %n', message: 'Til %N.' })
        const second = await notify({ ...byEmail.onlyThis, emailDispatchedAt: done, title: 'Så', url: '/events' })
        await queueDigest('test-digest', first.id)
        await queueDigest('test-digest', second.id)
        await tick()

        expect(server.contents).toHaveLength(1)
        const headers = headersOf(server.contents[0])
        expect(headers.get('From')).toBe('noreply@omega.ntnu.no')
        expect(headers.get('To')).toBe('test-digest@test.test')
        expect(headers.get('Subject')).toBe(digestSubject)
        expect(headers.get('List-Unsubscribe')).toBe(unsubscribeOf('test-digest'))
        expect(contentsRendered()).toEqual([{
            user: expect.objectContaining({ username: 'test-digest' }),
            channelName: undefined,
            html: expect.stringMatching(
                /Først Test[^]*Styrets kanal[^]*Til Test Testesen\.[^]*Så[^]*href="https:\/\/omega\.ntnu\.no\/events"/
            ),
        }])
    })

    test.each([
        { to: 'one of several', others: ['test-subscriber'] },
        { to: 'the only one', others: [] },
    ])('of a notification is left out for $to when the address is none, and it is over', async ({ others }) => {
        await createSubscriber('test-no-address')
        await prisma.user.update({ where: { username: 'test-no-address' }, data: { email: 'no address' } })
        for (const username of others) await createSubscriber(username)
        const { id } = await notify({ ...byEmail.onlyThis, title: 'to those who can be reached' })

        expect(await tick()).toBe(true)
        expect(server.tried).toEqual(others.map(username => `${username}@test.test`))
        expect((await prisma.notification.findUniqueOrThrow({ where: { id } })).emailDispatchedAt).not.toBeNull()
    })
})

describe('a push', () => {
    test('says what the notification does, as it is to the one it goes to, and is cut when it is long', async () => {
        await createSubscriber('test-subscriber')
        const { id } = await notify({
            ...byPush.onlyThis, title: 'Hei %n', message: `Til %u ${'a'.repeat(400)}`, url: '/events',
        })
        await tick()

        expect(mockPush).toHaveBeenCalledTimes(1)
        const [[browser, payload]] = mockPush.mock.calls
        expect(browser).toEqual({
            endpoint: 'https://push.example.com/test-subscriber',
            keys: { p256dh: 'key of test-subscriber', auth: 'secret of test-subscriber' },
        })
        expect(JSON.parse(String(payload))).toEqual({
            title: 'Hei Test',
            body: `${`Til test-subscriber ${'a'.repeat(400)}`.slice(0, 299)}…`,
            tag: `notification-${id}`,
            url: '/events',
        })
    })

    test('that fails is not tried again, and a browser that is gone is forgotten', async () => {
        const statusCodes: Record<string, number> = { 'test-gone': 410, 'test-unknown': 404, 'test-failing': 500 }
        for (const username of [...Object.keys(statusCodes), 'test-reached']) await createSubscriber(username)
        mockPush.mockImplementation(({ endpoint }) => {
            const statusCode = statusCodes[endpoint.replace('https://push.example.com/', '')]
            if (statusCode === undefined) return Promise.resolve(pushAccepted)
            return Promise.reject(new worker.WebPushError('not accepted', statusCode, {}, '', endpoint))
        })
        await notify({ ...byPush.onlyThis, title: 'to four browsers' })

        expect(await tick()).toBe(true)
        expect(await withClockAhead(6 * minutes, tick)).toBe(false)
        expect(mockPush).toHaveBeenCalledTimes(4)
        const kept = await prisma.browserPushSubscription.findMany({
            select: { user: { select: { username: true } } },
            orderBy: { user: { username: 'asc' } },
        })
        expect(kept.map(({ user }) => user.username)).toEqual(['test-failing', 'test-reached'])
    })
})

describe('the weekly digests', () => {
    const monday = DateTime.now().setZone('Europe/Oslo').startOf('week')
    const everyMethodButWeekly = { emailDispatchedAt: done, pushDispatchedAt: done }

    test('are sent from Monday in Oslo, with what was made before it', async () => {
        const { id } = await createTestUser('test-digest')
        await subscribe(id, channelId, { emailWeekly: true })
        const made = (title: string, at: DateTime) => notify({ ...everyMethodButWeekly, title, createdAt: at.toJSDate() })
        await made('Lørdag', monday.minus({ days: 2 }))
        await made('Mandag', monday.plus({ minutes: 10 }))

        await withClockAt(monday.minus({ minutes: 30 }), tick)
        expect(server.taken).toEqual([])

        await withClockAt(monday.plus({ minutes: 30 }), tick)
        expect(server.taken).toEqual(['test-digest@test.test'])
        expect(contentsRendered()).toMatchObject([{ html: expect.stringContaining('Lørdag') }])
        expect(contentsRendered()).toMatchObject([{ html: expect.not.stringContaining('Mandag') }])

        await withClockAt(monday.plus({ minutes: 31 }), tick)
        expect(server.taken).toHaveLength(1)
    })

    test('are let go when they are sent or never can be, and kept for an hour when they may be sent later', async () => {
        for (const username of ['test-sent', 'test-no-address', 'test-refused', 'test-later']) {
            const { id } = await createTestUser(username)
            await subscribe(id, channelId, { emailWeekly: true })
        }
        await prisma.user.update({ where: { username: 'test-no-address' }, data: { email: 'no address' } })
        refusals = { 'test-refused@test.test': '550 no such address', 'test-later@test.test': '451 try again later' }
        await notify({ ...everyMethodButWeekly, title: 'Lørdag', createdAt: monday.minus({ days: 2 }).toJSDate() })

        await withClockAt(monday.plus({ hours: 1 }), tick)
        expect(await usernamesQueued()).toEqual(['test-later'])
        expect(server.taken).toEqual(['test-sent@test.test'])

        refusals = {}
        await withClockAt(monday.plus({ hours: 1, minutes: 55 }), tick)
        expect(await usernamesQueued()).toEqual(['test-later'])

        await withClockAt(monday.plus({ hours: 2, minutes: 5 }), tick)
        expect(await usernamesQueued()).toEqual([])
        expect(server.taken).toEqual(['test-sent@test.test', 'test-later@test.test'])
    })

    test('are one line in the log when the server refuses them for good, with its answer', async () => {
        const lines = [jest.spyOn(worker.logger, 'warn'), jest.spyOn(worker.logger, 'error')]
        await createTestUser('test-refused')
        refusals = { 'test-refused@test.test': '550 no such address' }
        const { id } = await notify({ ...everyMethodButWeekly, emailWeeklyDispatchedAt: done, title: 'refused' })
        await queueDigest('test-refused', id)

        await tick()
        expect(lines.map(line => line.mock.calls)).toEqual([[], [[
            expect.stringContaining('refused it for good'),
            { error: expect.objectContaining({ responseCode: 550 }) },
        ]]])
        lines.forEach(line => line.mockRestore())
    })

    test('are one line in the log when the connections to the server cannot be set up, and are kept', async () => {
        await createTestUser('test-digest')
        const { id } = await notify({ ...everyMethodButWeekly, emailWeeklyDispatchedAt: done, title: 'not asked for' })
        await queueDigest('test-digest', id)
        sending.close()
        sending = sendThrough(server)
        const error = new Error('no connections')
        sending.transports.mockImplementationOnce(() => {
            throw error
        })
        const errors = spyOnErrors()

        await tick()
        expect(errors.mock.calls).toEqual([['Failed to send a weekly digest', { error }]])
        expect(await usernamesQueued()).toEqual(['test-digest'])
        errors.mockRestore()
    })

    test('are not sent again at the next tick when one that is sent could not be let go of', async () => {
        const errors = spyOnErrors()
        await createTestUser('test-digest')
        const { id } = await notify({ ...everyMethodButWeekly, emailWeeklyDispatchedAt: done, title: 'sent' })
        await queueDigest('test-digest', id)

        await whileRefused('DELETE ON "WeeklyMailOutboxEntry"', tick)
        expect(errors.mock.calls).toContainEqual(['Failed to send a weekly digest', { error: expect.any(Error) }])
        expect(await usernamesQueued()).toEqual(['test-digest'])

        await tick()
        await withClockAhead(55 * minutes, tick)
        expect(server.taken).toEqual(['test-digest@test.test'])

        await withClockAhead(65 * minutes, tick)
        expect(await usernamesQueued()).toEqual([])
        errors.mockRestore()
    })

    test('are given up when they have been queued for three days', async () => {
        await createTestUser('test-later')
        refusals = { 'test-later@test.test': '451 try again later' }
        const { id } = await notify({ ...everyMethodButWeekly, emailWeeklyDispatchedAt: done, title: 'never taken' })
        await queueDigest('test-later', id)

        await withClockAhead(71, tick)
        expect(await usernamesQueued()).toEqual(['test-later'])
        await withClockAhead(73, tick)
        expect(await usernamesQueued()).toEqual([])
    })

    test('are kept for longer than that when the server was not there for them', async () => {
        await createTestUser('test-unreached')
        const { id } = await notify({ ...everyMethodButWeekly, emailWeeklyDispatchedAt: done, title: 'never asked for' })
        await queueDigest('test-unreached', id)

        await withClockAhead(73, tick)
        expect(server.tried).toEqual(['test-unreached@test.test'])
        expect(await usernamesQueued()).toEqual(['test-unreached'])
    })
})

/** A worker started with the keys, which are read as its code is loaded, and what it uses of other modules. */
async function startWorker({ vapidPublicKey, vapidPrivateKey }: { vapidPublicKey: string, vapidPrivateKey: string }) {
    jest.resetModules()
    const environment = jest.replaceProperty(
        process, 'env', { ...process.env, VAPID_PUBLIC_KEY: vapidPublicKey, VAPID_PRIVATE_KEY: vapidPrivateKey }
    )
    const { workers } = await import('@/workers/definitions')
    environment.restore()
    const { default: logger } = await import('@/lib/logger')
    const { render } = await import('@react-email/render')
    const { WebPushError } = await import('web-push')
    const ticks = Object.entries(workers)
        .filter(([name]) => name.startsWith('notification'))
        .map(([, { tick: tickOfOne }]) => async () => await tickOfOne(() => {}) === true)
    return {
        ticks,
        tick: async () => (await Promise.all(ticks.map(tickOfOne => tickOfOne()))).includes(true),
        logger,
        render: jest.mocked(render),
        WebPushError,
    }
}

/** One subscribed to the channel by mail and by push, with one browser. */
async function createSubscriber(username: string) {
    const user = await createTestUser(username)
    const { id: userId } = user
    await subscribe(userId, channelId, { email: true, push: true })
    await prisma.browserPushSubscription.create({
        data: {
            userId,
            pushServiceUrl: `https://push.example.com/${username}`,
            publicKey: `key of ${username}`,
            authSecret: `secret of ${username}`,
        },
    })
    return user
}

/** One that is over for the feeds, whose worker would else have one more thing to do. */
function notify(data: Partial<Prisma.NotificationUncheckedCreateInput> & { title: string }) {
    return prisma.notification.create({
        data: { channelId, message: 'Noe har skjedd.', feedDispatchedAt: done, ...data },
    })
}

async function queueDigest(username: string, notificationId: number) {
    const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { username }, select: { id: true } })
    await prisma.weeklyMailOutboxEntry.create({ data: { userId, notificationId } })
}

async function usernamesQueued() {
    const entries = await prisma.weeklyMailOutboxEntry.findMany({ select: { user: { select: { username: true } } } })
    return entries.map(({ user }) => user.username)
}

function minutesAgo(count: number) {
    return new Date(Date.now() - count * 60 * 1000)
}

function withClockAt<Result>(time: DateTime, run: () => Promise<Result>) {
    return withClockAhead(time.diffNow().as('hours'), run)
}

/** Ticks until there is nothing more, as the worker's process does. */
async function untilIdle(tickOfOne: () => Promise<boolean>) {
    while (await tickOfOne());
}

function heldUp() {
    let arrive: (html: string) => void = () => {}
    const arrival = new Promise<string>(resolve => {
        arrive = resolve
    })
    return { arrival, arrive: (html: string) => arrive(html) }
}

/** Gives up waiting after two seconds, for the test to say what is missing. */
async function waitUntil(isSo: () => boolean) {
    const giveUpAt = performance.now() + 2000
    while (!isSo() && performance.now() < giveUpAt) await new Promise(resolve => setTimeout(resolve, 10))
}

/** Runs something while the database refuses a change, such as `DELETE ON "User"`. */
async function whileRefused<Result>(change: string, run: () => Promise<Result>) {
    await prisma.$executeRawUnsafe(
        "CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$"
    )
    await prisma.$executeRawUnsafe(`CREATE TRIGGER refuse BEFORE ${change} FOR EACH ROW EXECUTE FUNCTION refuse()`)
    try {
        return await run()
    } finally {
        await prisma.$executeRawUnsafe('DROP FUNCTION refuse() CASCADE')
    }
}

function spyOnErrors() {
    return jest.spyOn(worker.logger, 'error')
}

function titleOf(payload: string) {
    return z.object({ title: z.string() }).parse(JSON.parse(payload)).title
}

function headersOf(message: string) {
    const [head] = message.split('\r\n\r\n')
    const lines = head.replace(/\r\n\s+/g, ' ').split('\r\n')
    return new Map(lines.map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]))
}

function unsubscribeOf(username: string) {
    return `<https://omega.ntnu.no/users/${username}/notifications> (Varslingsinnstillinger)`
}

/** What each mail made was given to show, since rendering is off in tests. */
function contentsRendered() {
    return worker.render.mock.calls.map(([content]) => (isValidElement(content) ? content.props : null))
}
