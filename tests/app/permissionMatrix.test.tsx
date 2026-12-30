import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { permissionConfig } from '@/services/permissions/constants'
import { DomainContext } from '@/lib/sites/context'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

// The session and the domain are read from what a page has. The page is imported after the mocks.
const administrator = testSession({ permissions: ['PERMISSION_ADMIN', 'PERMISSION_USE'] })
const mockSession = { ofServer: administrator }
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession.ofServer) },
}))
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/admin/group-permissions')
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/app/(omegaweb)/admin/(permissions)/group-permissions/page')

let groupId: number

beforeAll(async () => {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    groupId = (await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'Oversiktsgruppen', shortName: 'oversiktsgruppen' } },
            permissions: { create: [{ permission: 'OMBUL_USE' }, { permission: 'PERMISSION_ADMIN' }] },
        },
    })).id
})

afterAll(async () => {
    await prisma.groupPermission.deleteMany({ where: { groupId } })
    await prisma.manualGroup.deleteMany({ where: { groupId } })
    await prisma.group.delete({ where: { id: groupId } })
})

test('the matrix marks what each group is given, leads to the page of the group, and changes nothing itself', async () => {
    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const markup = renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)
    const row = markup.split('<tr').find(part => part.includes('Oversiktsgruppen')) ?? ''
    const marked = row.split('<td').slice(1).map(cell => cell.includes('Ja'))

    expect(Object.keys(permissionConfig).filter((_, index) => marked[index])).toEqual(['OMBUL_USE', 'PERMISSION_ADMIN'])
    expect(marked).toHaveLength(Object.keys(permissionConfig).length)
    expect(row).toContain(`href="/admin/permissions-of-groups/${groupId}"`)
    expect(markup).not.toMatch(/<(form|input|button)\b/)
})

test('the matrix is not shown to one who may read the permissions and not give them', async () => {
    mockSession.ofServer = testSession({ permissions: ['PERMISSION_USE'] })
    const { default: page } = await loading

    await expect(page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }))
        .rejects.toMatchObject({ digest: expect.stringMatching(/^NEXT_REDIRECT;/) })
})
