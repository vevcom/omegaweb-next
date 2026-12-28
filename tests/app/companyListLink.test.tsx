import './siteRouter'
import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { formatVevenUri } from '@/lib/urlEncoding'
import { prisma } from '@/prisma-pn-client-instance'
import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'

let mockSession: AnySession = Session.empty()

// The session and the domain are the test's. The layout is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('contactor.no', '/'),
}))
const loading = import('@/app/(careers)/career/companies/[nameAndId]/layout')

test('the link to every company is above the name of one for those who may read them, not for a company user', async () => {
    const company = await prisma.company.create({ data: { name: 'Lenketest AS', description: '' } })

    mockSession = testSession({ permissions: ['COMPANY_USE'] })
    expect(await companyLayout(company)).toContain('>Bedrifter</a>')

    mockSession = Session.fromJsObject({
        ...Session.empty().toJsObject(),
        companyUser: { id: 1, email: 'kari@example.com', firstname: 'Kari', lastname: 'Nordmann', admin: true, company },
    })
    const ofCompanyUser = await companyLayout(company)
    expect(ofCompanyUser).toContain('Lenketest AS</h1>')
    expect(ofCompanyUser).not.toContain('Bedrifter')
})

async function companyLayout(company: { id: number, name: string }) {
    const { default: layout } = await loading
    const { prelude } = await prerender(await layout({
        children: null,
        params: Promise.resolve({ nameAndId: formatVevenUri(company.name, company.id) }),
    }))
    return new Response(prelude).text()
}
