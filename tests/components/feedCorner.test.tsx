import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'

const mockSession: { loading: boolean, session: AnySession } = { loading: false, session: testSession({}) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')
let mockPathname = '/events'

// What a page's providers give is given by mocks. The corner is imported after them.
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
const loadingCorner = import('@/components/Notifications/FeedCorner')

let user: UserFiltered
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    user = await prisma.user.create({
        data: {
            username: 'test-feedcorner',
            email: 'test-feedcorner@test.test',
            firstname: 'Testine',
            lastname: 'Testesen',
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    mockSession.session = testSession({ user })
    mockPathname = '/events'
    await notify('test-corner 1')
})

afterEach(async () => {
    await page.unmount()
    jest.restoreAllMocks()
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-corner' } } })
    await prisma.user.deleteMany({ where: { username: 'test-feedcorner' } })
})

test('the x marks one item as seen, and the next takes its place', async () => {
    for (const title of ['test-corner 2', 'test-corner 3', 'test-corner 4']) await notify(title)
    await show()
    await until(() => titles().length === 3)
    expect(titles()).toEqual(['test-corner 4', 'test-corner 3', 'test-corner 2'])
    expect(page.text()).toContain('og 1 til')

    await page.press('Marker test-corner 3 som sett')
    await until(() => !titles().includes('test-corner 3'))
    expect(titles()).toEqual(['test-corner 4', 'test-corner 2', 'test-corner 1'])
    expect(await prisma.feedItem.findMany({
        where: { userId: user.id, seenAt: { not: null } },
        select: { archivedAt: true, notification: { select: { title: true } } },
    })).toEqual([{ archivedAt: null, notification: { title: 'test-corner 3' } }])
})

test('an x that fails says so, and the item stays', async () => {
    await show()
    await until(() => titles().length === 1)
    mockSession.session = testSession({})
    await page.press('Marker test-corner 1 som sett')
    await until(() => alerts().includes('Du er ikke innlogget'))

    expect(alerts()).toContain('Du er ikke innlogget')
    expect(titles()).toEqual(['test-corner 1'])
})

test('what has come since is there on the next page and on return to the tab', async () => {
    await show()
    await until(() => titles().length === 1)

    await notify('test-corner 2')
    mockPathname = '/news'
    await page.render(await corner())
    await until(() => titles().length === 2)
    expect(titles()).toEqual(['test-corner 2', 'test-corner 1'])

    await notify('test-corner 3')
    await page.returnToTab()
    await until(() => titles().length === 3)
    expect(titles()).toEqual(['test-corner 3', 'test-corner 2', 'test-corner 1'])
})

test('the feed itself has no corner', async () => {
    await show()
    await until(() => titles().length === 1)

    mockPathname = '/users/test-feedcorner/feed'
    await page.render(await corner())
    expect(page.all('SECTION')).toEqual([])
})

test.each<[string, () => AnySession]>([
    ['a visitor', () => testSession({})],
    ['a company user', () => Session.fromJsObject({
        user: null,
        companyUser: { id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', company: { id: 1, name: 'C' }, admin: false },
        permissions: [],
        memberships: [],
    })],
    ['one who has not finished registering', () => testSession({ user: { ...user, acceptedTerms: null } })],
])('%s has no corner, and nothing is read', async (_, sessionOfReader) => {
    const reading = jest.spyOn(prisma.feedItem, 'findMany')
    mockSession.session = sessionOfReader()
    await show()
    await page.returnToTab()

    expect(page.all('SECTION')).toEqual([])
    expect(reading).not.toHaveBeenCalled()
})

async function notify(title: string) {
    const channel = await rootNotificationChannel.read.internalCall({})
    await prisma.notification.create({
        data: { channelId: channel.id, title, message: 'Hei', feedItems: { create: { userId: user.id } } },
    })
}

async function show() {
    page = await mountedInFakeDocument(await corner())
}

async function corner() {
    const { default: FeedCorner } = await loadingCorner
    return <FeedCorner />
}

function titles() {
    return page.all('B').map(textOf)
}

function alerts() {
    return page.all('P').filter(node => propsOf(node).role === 'alert').map(textOf)
}

async function until(isDone: () => boolean) {
    for (let turn = 0; turn < 100 && !isDone(); turn++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
}
