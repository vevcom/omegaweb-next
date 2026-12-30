import './requestHeaders'
import { mountedInFakeDocument, propsOf, textOf, until } from 'tests/fakeDocument'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

const administrator = testSession({ permissions: ['PERMISSION_ADMIN', 'PERMISSION_USE'] })
const everyoneHasIt = 'Alle har denne fra før, som standardtilgang.'

// The browser keeps the session the page was opened with, and the server reads that of each request. The indicator
// measures its scroller, which has no size here. The pages are imported after the mocks.
const mockSession: { ofBrowser: AnySession, ofServer: AnySession } = { ofBrowser: administrator, ofServer: administrator }
const mockRefresh = jest.fn()
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/admin/permissions-of-groups')
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession.ofBrowser }),
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession.ofServer) },
}))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.ofServer) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: jest.fn() }),
}))
jest.mock('../../src/app/_components/ScrollIndicator/ScrollIndicator', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = Promise.all([
    import('@/app/(omegaweb)/admin/(permissions)/permissions-of-groups/page'),
    import('@/app/(omegaweb)/admin/(permissions)/permissions-of-groups/[groupId]/page'),
    import('@/app/(omegaweb)/admin/(permissions)/default-permissions/page'),
])

let groupId: number

beforeEach(async () => {
    mockSession.ofServer = administrator
    mockRefresh.mockReset()
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    groupId = (await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'Tilgangsgruppen', shortName: 'tilgangsgruppen' } },
            permissions: { create: [{ permission: 'OMBUL_USE' }, { permission: 'CLASS_USE' }] },
        },
    })).id
    await prisma.defaultPermission.createMany({ data: [{ permission: 'CLASS_USE' }, { permission: 'JOBAD_USE' }] })
})

afterEach(async () => {
    await prisma.defaultPermission.deleteMany()
    await prisma.groupPermission.deleteMany({ where: { groupId } })
    await prisma.manualGroup.deleteMany({ where: { groupId } })
    await prisma.group.delete({ where: { id: groupId } })
})

test('the list of the groups leads to the page of each', async () => {
    const [{ default: page }] = await loading
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const markup = renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)

    expect(markup).toMatch(new RegExp(`href="/admin/permissions-of-groups/${groupId}"[^>]*>Tilgangsgruppen</a>`))
})

test('the page of a pensioned group lists its permissions and why they stand, with nothing to change them by', async () => {
    await prisma.group.update({ where: { id: groupId }, data: { pensioned: true } })
    const [{ default: list }, { default: page }] = await loading
    const props = { params: Promise.resolve({ groupId: String(groupId) }), searchParams: Promise.resolve({}) }
    const markupOf = (rendered: ReactNode) => renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)

    const markup = markupOf(await page(props))
    expect(markup).toContain('Tilgangsgruppen er pensjonert')
    expect(markup.match(/\([A-Z_]+\)/g)?.sort()).toEqual(['(CLASS_USE)', '(OMBUL_USE)'])
    expect(markup).not.toMatch(/<(form|input|button)\b/)

    const row = markupOf(await list(props)).split('<tr').find(part => part.includes('Tilgangsgruppen'))
    expect(row).toContain('Andre grupper, pensjonert')
})

test('the page of a group ticks what the group is given, and says apart from that what everyone has', async () => {
    const page = await pageOfGroup()

    expect(page.ticked()).toEqual(['CLASS_USE', 'OMBUL_USE'])
    expect(page.saidToBeEveryones()).toEqual(['CLASS_USE', 'JOBAD_USE'])
    await page.unmount()
})

test('a save gives the group what is ticked, takes from it what is not, and has pages gone back to read anew', async () => {
    const page = await pageOfGroup()
    await page.tick('OMBUL_USE', false)
    await page.tick('JOBAD_USE', true)
    expect(await held()).toEqual(['CLASS_USE', 'OMBUL_USE'])

    await page.press('Lagre')
    await until(async () => (await held()).includes('JOBAD_USE'))
    expect(await held()).toEqual(['CLASS_USE', 'JOBAD_USE'])
    await until(() => mockRefresh.mock.calls.length === 1)
    await page.unmount()
})

test('a page saved twice saves both, and one another has saved since is refused and keeps its ticks', async () => {
    const page = await pageOfGroup()
    let timesReadAnew = 0
    mockRefresh.mockImplementation(() => void page.readAnew().then(() => { timesReadAnew++ }))
    await page.tick('JOBAD_USE', true)
    await page.press('Lagre')
    await until(() => timesReadAnew === 1)
    await page.tick('OMBUL_USE', false)
    await page.press('Lagre')
    await until(() => timesReadAnew === 2)
    expect(await held()).toEqual(['CLASS_USE', 'JOBAD_USE'])

    await prisma.groupPermission.delete({ where: { groupId_permission: { groupId, permission: 'JOBAD_USE' } } })
    await page.tick('DOTS_ADMIN', true)
    await page.press('Lagre')
    await until(() => page.text().includes('Noen andre har lagret tilgangene siden du åpnet dem.'))
    expect(page.ticked()).toEqual(['CLASS_USE', 'DOTS_ADMIN', 'JOBAD_USE'])
    expect(await held()).toEqual(['CLASS_USE'])
    await page.unmount()
})

test('the default permissions saved twice from one page save both, and are refused after a save of another', async () => {
    const page = await pageOfDefaults()
    let timesReadAnew = 0
    mockRefresh.mockImplementation(() => void page.readAnew().then(() => { timesReadAnew++ }))
    await page.tick('OMBUL_USE', true)
    await page.press('Lagre')
    await until(() => timesReadAnew === 1)
    await page.tick('CLASS_USE', false)
    await page.press('Lagre')
    await until(() => timesReadAnew === 2)
    expect(await everyones()).toEqual(['JOBAD_USE', 'OMBUL_USE'])

    await prisma.defaultPermission.delete({ where: { permission: 'JOBAD_USE' } })
    await page.tick('COMMITTEE_USE', true)
    await page.press('Lagre')
    await until(() => page.text().includes('Noen andre har lagret tilgangene siden du åpnet dem.'))
    expect(page.ticked()).toEqual(['COMMITTEE_USE', 'JOBAD_USE', 'OMBUL_USE'])
    expect(await everyones()).toEqual(['OMBUL_USE'])
    await page.unmount()
})

test('one who has lost the permission since the page was opened is told so by the save, and keeps the ticks', async () => {
    const page = await pageOfGroup()
    mockSession.ofServer = testSession({
        user: await createTestUser('permissionsofgroupslost'),
        permissions: ['PERMISSION_USE'],
    })
    await page.tick('OMBUL_USE', false)
    await page.press('Lagre')

    await until(() => page.text().includes('PERMISSION_ADMIN\' for å få tilgang'))
    expect(page.ticked()).toEqual(['CLASS_USE'])
    expect(await held()).toEqual(['CLASS_USE', 'OMBUL_USE'])
    await page.unmount()
})

async function held() {
    const rows = await prisma.groupPermission.findMany({ where: { groupId } })
    return rows.map(({ permission }) => permission).sort()
}

async function everyones() {
    return (await prisma.defaultPermission.findMany()).map(({ permission }) => permission).sort()
}

async function pageOfGroup() {
    const [, { default: page }] = await loading
    return opened(() => page({
        params: Promise.resolve({ groupId: String(groupId) }),
        searchParams: Promise.resolve({}),
    }))
}

async function pageOfDefaults() {
    const [, , { default: page }] = await loading
    return opened(() => page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }))
}

async function opened(renderPage: () => Promise<ReactNode>) {
    const read = async () => <PageTitleProvider>{await renderPage()}</PageTitleProvider>
    const mounted = await mountedInFakeDocument(await read())

    // Each card has one box and names its permission in parentheses, so the boxes are in the order of the names.
    const cards = () => {
        const boxes = mounted.all('INPUT').filter(input => propsOf(input).type === 'checkbox')
        const names = mounted.all('I').flatMap(node => /^\(([A-Z_]+)\)$/.exec(textOf(node))?.[1] ?? [])
        expect(names).toHaveLength(boxes.length)
        return names.map((name, index) => ({ name, box: boxes[index] }))
    }
    return {
        text: mounted.text,
        readAnew: async () => mounted.render(await read()),
        press: mounted.press,
        unmount: mounted.unmount,
        ticked: () => cards().filter(({ box }) => propsOf(box).checked).map(({ name }) => name).sort(),
        saidToBeEveryones: () => mounted.text().split(/(?=\([A-Z_]+\))/)
            .filter(card => card.includes(everyoneHasIt))
            .map(card => card.slice(1, card.indexOf(')')))
            .sort(),
        tick: async (permission: Permission, checked: boolean) => {
            const card = cards().find(({ name }) => name === permission)
            if (!card) throw new Error(`No box for ${permission}.`)
            await mounted.tick(card.box, checked)
        },
    }
}
