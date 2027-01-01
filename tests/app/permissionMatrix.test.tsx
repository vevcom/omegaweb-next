import './siteRouter'
import './requestHeaders'
import { below, mountedInFakeDocument, propsOf, textOf, until } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { permissionConfig } from '@/services/permissions/constants'
import { DomainContext } from '@/lib/sites/context'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

// The end of the list is always in view.
Object.assign(globalThis, {
    IntersectionObserver: class {
        constructor(private readonly tell: (entries: unknown[]) => void) {}
        observe(target: unknown) {
            this.tell([{ target, isIntersecting: true, intersectionRatio: 1 }])
        }
        unobserve() {}
        disconnect() {}
    },
})

// The session and the domain are read from what a page has. The page is imported after the mocks.
const administrator = testSession({ permissions: ['PERMISSION_ADMIN', 'PERMISSION_USE'] })
const mockSession = { ofServer: administrator }
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: administrator }),
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession.ofServer) },
}))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.ofServer) },
}))
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/admin/group-permissions')
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/app/(omegaweb)/admin/(permissions)/group-permissions/page')

const amount = 120
const rowsAtFirst = 50
let groupIds: number[]

beforeAll(async () => {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const groups = await prisma.group.createManyAndReturn({
        data: Array.from({ length: amount }, () => ({ groupType: 'MANUAL_GROUP' as const, order })),
    })
    groupIds = groups.map(({ id }) => id)
    await prisma.manualGroup.createMany({
        data: groupIds.map(groupId => ({ groupId, name: `Gruppe ${groupId}`, shortName: `oversikt${groupId}` })),
    })
    await prisma.groupPermission.createMany({
        data: [
            { groupId: lastGroupId(), permission: 'OMBUL_USE' },
            { groupId: lastGroupId(), permission: 'PERMISSION_ADMIN' },
        ],
    })
})

afterAll(async () => {
    await prisma.groupPermission.deleteMany({ where: { groupId: { in: groupIds } } })
    await prisma.manualGroup.deleteMany({ where: { groupId: { in: groupIds } } })
    await prisma.group.deleteMany({ where: { id: { in: groupIds } } })
})

test('the page comes with a part of the groups and holds nothing to change them with, however many there are', async () => {
    const markup = renderToStaticMarkup(await matrix())
    const rows = markup.split('<tr').filter(row => row.includes('href="/admin/permissions-of-groups/'))

    expect(rows.length).toBe(rowsAtFirst)
    expect(markup).not.toMatch(/<(form|input|select|textarea)\b/)
    // The one button asks for more groups.
    expect(markup.match(/<button\b/g)).toHaveLength(1)
})

test('scrolled to its end it has every group once, each marked with what it is given and leading to its page', async () => {
    const page = await mountedInFakeDocument(await matrix())
    const rows = () => page.all('TR').flatMap(row => {
        const href = below(row).map(node => propsOf(node).href).find(found => typeof found === 'string')
        return typeof href === 'string' ? [{ href, cells: below(row).filter(node => node.nodeName === 'TD') }] : []
    })
    const everyGroup = await prisma.group.findMany({ select: { id: true }, orderBy: { id: 'asc' } })
    await until(() => rows().length >= everyGroup.length)

    expect(rows().map(({ href }) => href)).toEqual(everyGroup.map(({ id }) => `/admin/permissions-of-groups/${id}`))
    const marked = rows().at(-1)?.cells.map(cell => textOf(cell).includes('Ja')) ?? []
    expect(Object.keys(permissionConfig).filter((_, index) => marked[index])).toEqual(['OMBUL_USE', 'PERMISSION_ADMIN'])
    expect(marked).toHaveLength(Object.keys(permissionConfig).length)
    expect(['FORM', 'INPUT'].flatMap(page.all).length).toBe(0)
    await page.unmount()
})

test('the matrix is not shown to one who may read the permissions and not give them', async () => {
    mockSession.ofServer = testSession({ permissions: ['PERMISSION_USE'] })

    await expect(matrix()).rejects.toMatchObject({ digest: expect.stringMatching(/^NEXT_REDIRECT;/) })
})

function lastGroupId() {
    return groupIds[groupIds.length - 1]
}

async function matrix() {
    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    return <PageTitleProvider>{rendered}</PageTitleProvider>
}
