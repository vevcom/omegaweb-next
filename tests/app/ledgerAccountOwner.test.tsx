import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { Permission } from '@/prisma-generated-pn-types'

const caller: { permissions: Permission[] } = { permissions: [] }

// The session and the domain are the test's. The page is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: {
        fromNextAuth: () => Promise.resolve(
            Session.fromJsObject({ user: null, permissions: caller.permissions, memberships: [] })
        ),
    },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
const loadingPage = import('@/app/(omegaweb)/admin/accounts/[accountId]/page')

beforeEach(() => {
    caller.permissions = ['LEDGER_ADMIN', 'USERS_USE']
})

describe('the administrator\'s page of an account names its owner', () => {
    test('a group\'s account by its name in the list', async () => {
        const { id } = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Kioskkontoen' } })

        expect((await open(id)).title).toBe('Kioskkontoen')
    })

    test.each([null, '', '  '])('a group\'s account with the name %j as a group\'s', async name => {
        const { id } = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name } })

        expect((await open(id)).title).toBe('Gruppekonto')
    })

    test('a member\'s account by the member, with a link to the profile', async () => {
        const { title, shown } = await open(await memberAccount('kontoeier'))

        expect(title).toBe('Kontoen til Kari Nordmann')
        expect(shown).toMatch(/<a [^>]*href="[^"]*\/users\/kontoeier"[^>]*>Kari Nordmann<\/a>/)
    })

    test('with a link that leads to the profile also when the username holds a slash or a percent sign', async () => {
        const { shown } = await open(await memberAccount('a/50%'))

        expect(shown).toMatch(/<a [^>]*href="[^"]*\/users\/a%2F50%25"[^>]*>Kari Nordmann<\/a>/)
    })

    test('not to one who may not open the profile', async () => {
        caller.permissions = ['LEDGER_ADMIN']

        await expectUnnamed('skjult')
    })

    test('not when the member is archived, whose profile no one opens', async () => {
        await expectUnnamed('arkivert', true)
    })
})

async function memberAccount(username: string, archived = false) {
    const { ledgerAccountId } = await prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            archived,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    return ledgerAccountId
}

async function open(accountId: number) {
    const props = { params: Promise.resolve({ accountId: `${accountId}` }), searchParams: Promise.resolve({}) }
    const { default: Page, generateMetadata } = await loadingPage
    const { title } = await generateMetadata(props)
    const { prelude } = await prerender(<PageTitleProvider>{await Page(props)}</PageTitleProvider>)
    return { title, shown: (await new Response(prelude).text()).replaceAll('<!-- -->', '') }
}

async function expectUnnamed(username: string, archived = false) {
    const { title, shown } = await open(await memberAccount(username, archived))
    expect(title).toBe('Medlemskonto')
    expect(shown).toContain('Kontooversikt')
    expect(shown).not.toMatch(new RegExp(`Nordmann|${username}`))
}
