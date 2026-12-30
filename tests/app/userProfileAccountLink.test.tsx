import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const mockRequest: { session: AnySession } = { session: testSession({}) }

// The session is the test's, and of the layout only the links of its menu are rendered. It is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/app/_components/MenuPanes/MenuPanes', () => ({
    __esModule: true,
    default: ({ groups }: { groups: { links: { key: string, href: string, name: string }[] }[] }) => groups
        .flatMap(group => group.links)
        .map(link => <a key={link.key} href={link.href}>{link.name}</a>),
}))
const loading = import('@/app/(omegaweb)/users/[username]/layout')

let member: UserFiltered
let other: UserFiltered
let accountLink: string

beforeAll(async () => {
    member = await createUser('account-link-member')
    other = await createUser('account-link-other')
    const { ledgerAccountId } = await prisma.user.findUniqueOrThrow({ where: { id: member.id } })
    accountLink = `href="/admin/accounts/${ledgerAccountId}"`
})

describe('the link in the menu of a member\'s pages to the page an administrator opens their account on', () => {
    test('is offered to one who may administrate every account', async () => {
        expect(await profileOfMemberFor(other, ['USERS_USE', 'LEDGER_ADMIN'])).toContain(accountLink)
    })

    test('is offered to no other administrator, to no other member and not to the member', async () => {
        expect(await profileOfMemberFor(other, ['USERS_USE', 'USERS_ADMIN', 'LEDGER_USE'])).not.toContain('/admin/accounts')
        expect(await profileOfMemberFor(other, ['USERS_USE'])).not.toContain('/admin/accounts')
        expect(await profileOfMemberFor(member, ['USERS_USE', 'LEDGER_USE'])).not.toContain('/admin/accounts')
    })
})

function createUser(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER', frozen: true } },
        },
        select: userPrivateSelection,
    })
}

async function profileOfMemberFor(user: UserFiltered, permissions: Permission[]) {
    mockRequest.session = testSession({ user, permissions })
    const { default: layout } = await loading
    const rendered = await layout({ params: Promise.resolve({ username: member.username }), children: null })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}
