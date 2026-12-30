import './siteRouter'
import './requestHeaders'
import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'
import type { ReactNode } from 'react'

const mockRequest: { session: AnySession } = { session: testSession({}) }

// The session is the test's, and of the profile only its details are rendered. The page is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/app/_components/User/UserProfile', () => ({
    __esModule: true,
    default: ({ details }: { details: ReactNode }) => details,
}))
jest.mock('../../src/app/(omegaweb)/users/[username]/UserNavBar', () => ({ __esModule: true, default: () => null }))
const loading = import('@/app/(omegaweb)/users/[username]/page')

let member: UserFiltered
let other: UserFiltered

beforeAll(async () => {
    const acceptedTerms = new Date()
    member = await insertTestUser('contact-member', {
        firstname: 'Bjørn', lastname: 'Ås', mobile: '99887766', allergies: 'Nøtter', acceptedTerms,
    })
    other = await insertTestUser('contact-other', { acceptedTerms })
})

describe('the link that saves a member as a contact', () => {
    test.each(['USERS_USE', 'USERS_ADMIN'] as const)('holds the name and the email alone, with %s', async permission => {
        const html = await profileOfMemberFor(testSession({ user: other, permissions: ['USERS_USE', permission] }))
        const [, content] = /href="data:text\/vcard;charset=utf-8,([^"]*)" download="contact-member.vcf"/.exec(html) ?? []
        expect(decodeURIComponent(content)).toBe([
            'BEGIN:VCARD',
            'VERSION:3.0',
            'N:Ås;Bjørn;;;',
            'FN:Bjørn Ås',
            `EMAIL;TYPE=INTERNET:${member.email}`,
            'END:VCARD',
            '',
        ].join('\r\n'))
    })

    test('is not on one\'s own profile', async () => {
        const html = await profileOfMemberFor(testSession({ user: member, permissions: ['USERS_USE'] }))
        expect(html).toContain(member.email)
        expect(html).not.toContain('text/vcard')
    })
})

async function profileOfMemberFor(session: AnySession) {
    mockRequest.session = session
    const { default: page } = await loading
    const rendered = await page({
        params: Promise.resolve({ username: member.username }),
        searchParams: Promise.resolve({}),
    })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}
