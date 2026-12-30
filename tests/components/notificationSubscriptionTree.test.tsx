import { mountedInFakeDocument, propsOf, until } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { subChannelsMark } from '@/components/Notifications/subChannelsMark'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { availableNotificationMethodIncluder } from '@/services/notifications/channels/subservice/constants'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOff, allNotificationMethodsOn } from '@/services/notifications/constants'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { resolveSubscriptions } from '@/services/notifications/subscription/resolve'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { MinimizedSubscription } from '@/services/notifications/subscription/types'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

const all = allNotificationMethodsOn
const off = allNotificationMethodsOff
const mail = { ...off, email: true }
const push = { ...off, push: true }

describe('what a folded row says of the channels under it', () => {
    const [above, row, between, lowest] = [1, 2, 3, 4]

    test.each<[string, NotificationMethodGeneral, NotificationMethodGeneral[], string | null]>([
        ['none set to something else', mail, [mail, mail], null],
        ['a row that is off, with one on', off, [push, off], 'Av · 1 underkanal på'],
        ['a row that is off, with several on', off, [push, mail], 'Av · 2 underkanaler på'],
        ['a row that is on, with one off', mail, [off, mail], 'På · 1 underkanal av'],
        ['a row that is on, with other methods on', mail, [push, mail], 'På · 1 underkanal med andre valg'],
        ['both off and with other methods', mail, [off, push, off], 'På · 2 underkanaler av, 1 med andre valg'],
    ])('%s', (_, ofRow, own, mark) => {
        expect(subChannelsMark(ofRow, own.map(methods => subChannel(methods)))).toBe(mark)
    })

    test('a channel is not other for a method it does not offer', () => {
        const withoutPush = subChannel(mail, { ...all, push: false })
        expect(subChannelsMark({ ...mail, push: true }, [withoutPush])).toBeNull()
    })

    test.each<[string, MinimizedSubscription, NotificationMethodGeneral, string | null]>([
        ['the row are as it is', { channelId: row, methods: mail }, all, null],
        ['one between are on with it', { channelId: between, methods: mail }, all, 'Av · 2 underkanaler på'],
        ['one above get what the row does not offer', { channelId: above, methods: mail }, push, 'Av · 2 underkanaler på'],
    ])('channels that follow %s', (_, choice, offeredByRow, mark) => {
        const [ofRow, ...under] = resolveSubscriptions([
            { id: above, parentId: above, availableMethods: all },
            { id: row, parentId: above, availableMethods: offeredByRow },
            { id: between, parentId: row, availableMethods: all },
            { id: lowest, parentId: between, availableMethods: all },
        ], [choice], [row, between, lowest])
        expect(subChannelsMark(ofRow.methods, under.map(subscription => ({
            availableMethods: all,
            subscription: { ...subscription, hasAccess: true },
        })))).toBe(mark)
    })
})

const mockSession: { loading: boolean, session: AnySession } = { loading: false, session: testSession({}) }
const mockRefresh = jest.fn()
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// What a page's providers give is given by mocks. The tree is imported after them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loadingTree = import('@/components/Notifications/NotificationSubscriptionTree')

describe('the tree', () => {
    let userId: number
    let channelIds: number[]
    let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

    beforeEach(async () => {
        const user = await prisma.user.create({
            data: {
                username: 'test-subscription-tree',
                email: 'test-subscription-tree@test.test',
                firstname: 'Testine',
                lastname: 'Testesen',
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        userId = user.id
        mockSession.session = testSession({ user })
        const top = await createChannel('test-tree', await rootNotificationChannel.read.internalCall({}))
        const middle = await createChannel('test-tree middle', top)
        const lowest = await createChannel('test-tree lowest', middle)
        channelIds = [top.id, middle.id, lowest.id]
        page = await mountedInFakeDocument(await readTree())
    })

    afterEach(async () => {
        await page.unmount()
        mockRefresh.mockReset()
        await prisma.user.deleteMany({ where: { username: 'test-subscription-tree' } })
        for (const id of channelIds.toReversed()) await prisma.notificationChannel.delete({ where: { id } })
    })

    test('is folded at first, and each arrow opens and closes the channels right under its own', async () => {
        expect(names()).toEqual(['test-tree'])
        expect(isOpen('test-tree')).toBe(false)

        await page.press(arrowOf('test-tree'))
        expect(names()).toEqual(['test-tree', 'test-tree middle'])
        expect(isOpen('test-tree')).toBe(true)
        expect(isOpen('test-tree middle')).toBe(false)

        await page.press(arrowOf('test-tree'))
        expect(names()).toEqual(['test-tree'])
    })

    test('a channel that is on is folded at first as one that is off', async () => {
        await notificationSubscriptionOperations.update.internalCall({
            params: { userId, channelId: channelIds[0] },
            data: all,
        })
        await page.unmount()
        page = await mountedInFakeDocument(await readTree())
        expect(names()).toEqual(['test-tree'])

        await page.press(arrowOf('test-tree'))
        expect(names()).toEqual(['test-tree', 'test-tree middle'])
    })

    test('with a whole page starts with its top open, which its arrow closes, and those under it folded', async () => {
        await page.unmount()
        page = await mountedInFakeDocument(await readTree({ wholePage: true }))
        expect(names()).toEqual(['test-tree', 'test-tree middle'])
        expect(isOpen('test-tree middle')).toBe(false)

        await page.press(arrowOf('test-tree'))
        expect(names()).toEqual(['test-tree'])
    })

    test('a save in an opened row leaves it open, and the folded row then says what is under it at any depth', async () => {
        await page.press(arrowOf('test-tree'))
        await page.press(arrowOf('test-tree middle'))
        const boxes = page.all('INPUT')
        await page.tick(boxes[boxes.length - 1], true)
        await until(() => mockRefresh.mock.calls.length === 1)
        // What a refresh does: the page is read again and given to the tree that is there.
        await page.render(await readTree())
        expect(names()).toEqual(['test-tree', 'test-tree middle', 'test-tree lowest'])
        expect(page.text()).not.toContain('Av · 1 underkanal på')

        await page.press(arrowOf('test-tree'))
        expect(page.text()).toContain('Av · 1 underkanal på')
    })

    async function readTree({ wholePage }: { wholePage?: boolean } = {}) {
        const { default: NotificationSubscriptionTree } = await loadingTree
        const channels = await prisma.notificationChannel.findMany({
            where: { id: { in: channelIds } },
            include: availableNotificationMethodIncluder,
        })
        const subscriptions = await notificationSubscriptionOperations.read.internalCall({
            params: { userId, channelIds },
        })
        return <NotificationSubscriptionTree
            userId={userId}
            channels={channels}
            subscriptions={subscriptions}
            wholePage={wholePage}
        />
    }

    function names() {
        return page.all('B').map(node => propsOf(node).children)
    }

    function isOpen(name: string) {
        return propsOf(page.labelled('BUTTON', arrowOf(name)))['aria-expanded']
    }
})

function arrowOf(name: string) {
    return `Underkanaler av ${name}`
}

function subChannel(methods: NotificationMethodGeneral, availableMethods = all) {
    return { availableMethods, subscription: { channelId: 1, methods, explicit: true, hasAccess: true } }
}

function createChannel(name: string, parent: { id: number, mailAliasId: number }) {
    return prisma.notificationChannel.create({
        data: {
            name,
            description: name,
            purpose: 'MANUAL',
            parent: { connect: { id: parent.id } },
            mailAlias: { connect: { id: parent.mailAliasId } },
            availableMethods: { create: all },
        },
    })
}
