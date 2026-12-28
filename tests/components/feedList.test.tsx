import { mountedInFakeDocument } from 'tests/fakeDocument'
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
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// What a page's providers give is given by mocks. The list is imported after them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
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
})

async function showList() {
    const [{ default: FeedList }, { Paging }, { FeedPaging }, { PagingContext }] = await Promise.all([
        loadingList, loadingPaging, loadingFeedPaging, loadingContext,
    ])
    const items = await feedOperations.readPage.internalCall({
        params: { paging: { page: { pageSize: 20, page: 0, cursor: null }, details: { userId } } },
    })
    page = await mountedInFakeDocument(
        <Paging.Provider
            paging={PagingContext.bind(FeedPaging, { authorizerData: { userId } })}
            startPage={{ pageSize: 20, page: 0 }}
            details={{ userId }}
            serverRenderedData={items}
        >
            <FeedList userId={userId} />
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

async function until(isDone: () => Promise<boolean>) {
    for (let turn = 0; turn < 100 && !await isDone(); turn++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
}
