import { mountedInFakeDocument, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { feedOperations } from '@/services/notifications/feed/operations'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const mockSession: { loading: boolean, session: AnySession } = { loading: false, session: testSession({}) }
const mockRefresh = jest.fn()
// What an action waits for before it reads the session.
let mockHeld: Promise<void> = Promise.resolve()
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// What a page's providers give is given by mocks. The list is imported after them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => mockHeld.then(() => mockSession.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loadingList = import('@/app/(omegaweb)/users/[username]/(user-pages)/feed/FeedList')
const loadingPaging = import('@/components/Paging/Paging')
const loadingFeedPaging = import('@/contexts/paging/FeedPaging')
const loadingContext = import('@/contexts/paging/PagingContext')

// Each element watched, and what tells that it has come into view.
const watched = new Map<unknown, (isIntersecting: boolean) => void>()
Object.assign(globalThis, {
    IntersectionObserver: class {
        thresholds = [0]
        constructor(private readonly tell: (entries: unknown[]) => void) {}
        observe(target: unknown) {
            watched.set(target, isIntersecting => this.tell([
                { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 },
            ]))
        }
        unobserve(target: unknown) {
            watched.delete(target)
        }
        disconnect() {}
    },
})

let userId: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const user = await prisma.user.create({
        data: {
            username: 'test-feedlist',
            email: 'test-feedlist@test.test',
            firstname: 'Testine',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    userId = user.id
    mockSession.session = testSession({ user })
    const channel = await rootNotificationChannel.read.internalCall({})
    for (const title of ['test-list 1', 'test-list 2', 'test-list 3']) {
        await prisma.notification.create({
            data: { channelId: channel.id, title, message: 'Hei', feedItems: { create: { userId } } },
        })
    }
})

afterEach(async () => {
    await page.unmount()
    watched.clear()
    mockRefresh.mockReset()
    mockHeld = Promise.resolve()
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-list' } } })
    await prisma.user.deleteMany({ where: { username: 'test-feedlist' } })
})

test('the items that come into view are marked as seen, and keep their mark as new while the list is open', async () => {
    await showList()
    const [newest, middle, oldest] = page.all('LI')
    await act(async () => {
        watched.get(newest)?.(true)
        watched.get(middle)?.(true)
        watched.get(oldest)?.(false)
        await new Promise(resolve => setTimeout(resolve, 50))
    })
    await until(async () => (await seen()).length > 0)

    expect(await seen()).toEqual(['test-list 2', 'test-list 3'])
    expect(page.text().match(/Ny/g)).toHaveLength(3)
    await page.unmount()
    expect(mockRefresh).not.toHaveBeenCalled()
})

test('an archived item leaves the list at once, and is in the archived one, with no button to archive it', async () => {
    await showList()
    await page.press('Arkiver test-list 2')
    await until(() => Promise.resolve(page.all('LI').length === 2))

    expect(page.all('H3').map(textOf)).toEqual(['Nytest-list 3', 'Nytest-list 1'])
    expect(mockRefresh).not.toHaveBeenCalled()
    await page.unmount()
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    await showList({ archived: true })
    expect(page.all('H3').map(textOf)).toEqual(['test-list 2'])
    expect(page.all('BUTTON').map(textOf)).not.toContain('Arkiver')
})

test('an item whose archiving is answered after the list was left refreshes the page then', async () => {
    await showList()
    let answer = () => {}
    mockHeld = new Promise(resolve => {
        answer = resolve
    })
    await page.press('Arkiver test-list 2')
    await page.unmount()
    expect(await archivedTitles()).toEqual([])
    expect(mockRefresh).not.toHaveBeenCalled()

    answer()
    await until(async () => (await archivedTitles()).length > 0 && mockRefresh.mock.calls.length > 0)
    expect(await archivedTitles()).toEqual(['test-list 2'])
    expect(mockRefresh).toHaveBeenCalledTimes(1)
})

async function showList({ archived } = { archived: false }) {
    const [{ default: FeedList }, { Paging }, { FeedPaging }, { PagingContext }] = await Promise.all([
        loadingList, loadingPaging, loadingFeedPaging, loadingContext,
    ])
    const items = await feedOperations.readPage.internalCall({
        params: { paging: { page: { pageSize: 20, page: 0, cursor: null }, details: { userId, archived } } },
    })
    page = await mountedInFakeDocument(
        <Paging.Provider
            paging={PagingContext.bind(FeedPaging, { authorizerData: { userId } })}
            startPage={{ pageSize: 20, page: 0 }}
            details={{ userId, archived }}
            serverRenderedData={items}
        >
            <FeedList userId={userId} archived={archived} />
        </Paging.Provider>
    )
}

async function seen() {
    const items = await prisma.feedItem.findMany({
        where: { userId, seenAt: { not: null } },
        select: { notification: { select: { title: true } } },
        orderBy: { notificationId: 'asc' },
    })
    return items.map(item => item.notification.title)
}

async function archivedTitles() {
    const items = await prisma.feedItem.findMany({
        where: { userId, archivedAt: { not: null } },
        select: { notification: { select: { title: true } } },
    })
    return items.map(item => item.notification.title)
}

async function until(isDone: () => Promise<boolean>) {
    for (let turn = 0; turn < 100 && !await isDone(); turn++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
}
