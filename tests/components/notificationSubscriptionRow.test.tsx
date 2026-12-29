import { mountedInFakeDocument, propsOf, until } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { availableNotificationMethodIncluder } from '@/services/notifications/channels/subservice/constants'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'

const mockSession: { loading: boolean, session: AnySession } = { loading: false, session: testSession({}) }
const mockRefresh = jest.fn()
// What each save waits for before it reads the session, in the order they reach the server. One with none waits for nothing.
const mockHeld: Promise<void>[] = []
const mockReached = jest.fn()
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// What a page's providers give is given by mocks. The row is imported after them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: {
        fromNextAuth: async () => {
            mockReached()
            await mockHeld.shift()
            return mockSession.session
        },
    },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loadingRow = import('@/components/Notifications/UpdateNotificationSubscription')

const withSubChannels = 'Bruk også for underkanalene'

let userId: number
let channel: ExpandedNotificationChannel
let subChannel: ExpandedNotificationChannel
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const user = await prisma.user.create({
        data: {
            username: 'test-subscription-row',
            email: 'test-subscription-row@test.test',
            firstname: 'Testine',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    userId = user.id
    mockSession.session = testSession({ user })
    channel = await createChannel('test-row', await rootNotificationChannel.read.internalCall({}))
    subChannel = await createChannel('test-row under', channel)
    await show()
})

afterEach(async () => {
    await page.unmount()
    mockHeld.length = 0
    mockRefresh.mockReset()
    mockReached.mockReset()
    await prisma.user.deleteMany({ where: { username: 'test-subscription-row' } })
    await prisma.notificationChannel.deleteMany({ where: { id: subChannel.id } })
    await prisma.notificationChannel.deleteMany({ where: { id: channel.id } })
})

test('a box that is ticked saves the whole row once, for the channel alone', async () => {
    await saveOwn(subChannel, { ...allNotificationMethodsOff, feed: true })
    await tick('Push-varsel', true)
    await until(() => mockRefresh.mock.calls.length === 1)

    expect(mockReached).toHaveBeenCalledTimes(1)
    expect(await methodsOf(channel)).toEqual({ ...allNotificationMethodsOff, push: true })
    expect(await methodsOf(subChannel)).toEqual({ ...allNotificationMethodsOff, feed: true })
})

test('a change made while a save is on its way shows at once and is what the server is left with', async () => {
    const [answerFirst, answerSecond] = [hold(), hold()]
    await tick('E-post', true)
    await tick('Feed', true)
    await tick('E-post', false)
    expect(['E-post', 'Feed'].map(isTicked)).toEqual([false, true])

    // The second is not sent before the first is answered, so an answer to it cannot come first.
    answerSecond()
    await until(() => mockReached.mock.calls.length > 0)
    expect(mockReached).toHaveBeenCalledTimes(1)
    answerFirst()
    await until(() => mockRefresh.mock.calls.length === 2)

    expect(mockReached).toHaveBeenCalledTimes(2)
    expect(await methodsOf(channel)).toEqual({ ...allNotificationMethodsOff, feed: true })
})

test('a save that is refused puts the box back and says why', async () => {
    await tick('E-post', true)
    await until(() => mockRefresh.mock.calls.length === 1)
    mockSession.session = testSession({})
    await tick('Feed', true)
    await until(() => alerts().includes('Du er ikke innlogget'))

    expect(['E-post', 'Feed'].map(isTicked)).toEqual([true, false])
    expect(await methodsOf(channel)).toEqual({ ...allNotificationMethodsOff, email: true })
})

test('the button saves the row for the channels under it too, also between two changes, and only that once', async () => {
    await saveOwn(subChannel, { ...allNotificationMethodsOff, feed: true })
    const answer = hold()
    await tick('E-post', true)
    await page.press(withSubChannels)
    await tick('Push-varsel', true)
    answer()
    await until(() => mockRefresh.mock.calls.length === 2)
    expect(await methodsOf(channel)).toEqual({ ...allNotificationMethodsOff, email: true, push: true })
    expect(await methodsOf(subChannel)).toBeUndefined()

    await saveOwn(subChannel, { ...allNotificationMethodsOff, feed: true })
    await tick('E-post', false)
    await until(() => mockRefresh.mock.calls.length === 3)
    expect(await methodsOf(subChannel)).toEqual({ ...allNotificationMethodsOff, feed: true })
})

test('the button saves a row that is not changed, which then no longer follows the one above', async () => {
    await page.press(withSubChannels)
    await until(() => mockRefresh.mock.calls.length === 1)
    expect(await methodsOf(channel)).toEqual(allNotificationMethodsOff)
})

test('a row without sub-channels has no such button', async () => {
    const buttons = () => page.all('BUTTON').map(node => propsOf(node)['aria-label'])
    expect(buttons()).toEqual([withSubChannels])

    await page.unmount()
    await show({ hasChildren: false })
    expect(buttons()).toEqual([])
})

async function show({ hasChildren = true } = {}) {
    const { default: UpdateNotificationSubscription } = await loadingRow
    page = await mountedInFakeDocument(<UpdateNotificationSubscription
        userId={userId}
        channel={channel}
        subscription={{
            channelId: channel.id,
            methods: allNotificationMethodsOff,
            explicit: false,
            hasAccess: true,
        }}
        inherited
        hasChildren={hasChildren}
    />)
}

function createChannel(name: string, parent: { id: number, mailAliasId: number }) {
    return prisma.notificationChannel.create({
        data: {
            name,
            description: name,
            purpose: 'MANUAL',
            parent: { connect: { id: parent.id } },
            mailAlias: { connect: { id: parent.mailAliasId } },
            availableMethods: { create: allNotificationMethodsOn },
        },
        include: availableNotificationMethodIncluder,
    })
}

function saveOwn({ id }: { id: number }, methods: NotificationMethodGeneral) {
    return notificationSubscriptionOperations.update.internalCall({
        params: { userId, channelId: id },
        data: methods,
    })
}

async function methodsOf({ id }: { id: number }) {
    const subscription = await prisma.notificationSubscription.findUnique({
        where: { userId_channelId: { userId, channelId: id } },
        select: { methods: { select: allNotificationMethodsOn } },
    })
    return subscription?.methods
}

/** Holds the next save not held yet, until what is given is called. */
function hold() {
    let answer: () => void = () => undefined
    mockHeld.push(new Promise<void>(resolve => {
        answer = resolve
    }))
    return answer
}

function tick(method: string, checked: boolean) {
    return page.tick(boxOf(method), checked)
}

function isTicked(method: string) {
    return propsOf(boxOf(method)).checked
}

function boxOf(method: string) {
    const { htmlFor } = propsOf(page.labelled('LABEL', method))
    const box = page.all('INPUT').find(input => propsOf(input).id === htmlFor)
    if (!box) throw new Error(`No box for ${method}.`)
    return box
}

function alerts() {
    return page.all('P').filter(node => propsOf(node).role === 'alert').map(node => propsOf(node).children)
}
