import { SessionProvider, useSession } from '@/auth/session/useSession'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, describe, expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'

const company = { id: 1, name: 'Bedriften' }
let user: UserFiltered

beforeAll(async () => {
    user = await prisma.user.create({
        data: {
            username: 'ola',
            firstname: 'Ola',
            lastname: 'Nordmann',
            email: 'ola@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
})

describe('the session in the browser of one NextAuth says is not signed in', () => {
    test('has the default permissions of the session the server read, when that is a visitor\'s', () => {
        expect(permissionsSignedOut({ user: null, permissions: ['OMEGAQUOTES_USE'], memberships: [] }))
            .toBe('OMEGAQUOTES_USE')
    })

    test('has no permissions while the session the server read is still a user\'s or a company user\'s', () => {
        expect(permissionsSignedOut({ user, permissions: ['OMEGAQUOTES_USE'], memberships: [] })).toBe('')
        expect(permissionsSignedOut({
            user: null,
            companyUser: { id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', admin: false, company },
            permissions: ['OMEGAQUOTES_USE'],
            memberships: [],
        })).toBe('')
    })
})

function permissionsSignedOut(serverSession: SessionMaybeUser) {
    return renderToStaticMarkup(
        <SessionProvider nextAuthSession={null} serverSession={serverSession}>
            <Permissions />
        </SessionProvider>
    )
}

function Permissions() {
    const current = useSession()
    return current.loading ? 'loading' : current.session.permissions.join()
}
