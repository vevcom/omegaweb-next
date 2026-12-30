import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Session } from '@/auth/session/Session'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const pages: string[] = ['permissions-of-groups', 'group-permissions']

const cases: { holding: string, permissions: Permission[], offered: boolean }[] = [
    { holding: 'the administering permission alone', permissions: ['PERMISSION_ADMIN'], offered: false },
    { holding: 'the reading permission alone', permissions: ['PERMISSION_USE'], offered: false },
    { holding: 'both', permissions: ['PERMISSION_ADMIN', 'PERMISSION_USE'], offered: true },
]

afterEach(() => { jest.restoreAllMocks() })

describe('the group permissions in the admin menu', () => {
    test.each(cases)('are offered to one holding $holding: $offered', async ({ permissions, offered }) => {
        const session = Session.fromJsObject({ user: null, permissions, memberships: [] })
        // The mail server's items read who owns what in it, with the session of the render.
        jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(session)

        const links = (await adminNavDef.visible(session)).flatMap(group => group.links.map(link => link.key))

        expect(links.filter(link => pages.includes(link))).toEqual(offered ? pages : [])
    })
})
