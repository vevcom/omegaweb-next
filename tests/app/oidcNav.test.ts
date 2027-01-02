import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Session } from '@/auth/session/Session'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const cases: { permissions: Permission[], offered: boolean }[] = [
    { permissions: ['OIDC_ADMIN'], offered: true },
    { permissions: ['STATUS_ADMIN'], offered: true },
    { permissions: ['PERMISSION_ADMIN', 'PERMISSION_USE', 'MAILSERVER_ADMIN'], offered: false },
]

afterEach(() => { jest.restoreAllMocks() })

describe('the services that sign in here, in the admin menu', () => {
    test.each(cases)('are offered to one holding $permissions: $offered', async ({ permissions, offered }) => {
        const session = Session.fromJsObject({ user: null, permissions, memberships: [] })
        // The mail server's items read who owns what in it, with the session of the render.
        jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(session)

        const links = (await adminNavDef.visible(session)).flatMap(group => group.links.map(link => link.key))

        expect(links.includes('oidc')).toBe(offered)
    })
})
