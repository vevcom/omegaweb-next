import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { Session } from '@/auth/session/Session'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

async function linksFor(permissions: Permission[]) {
    const session = Session.fromJsObject({ user: null, permissions, memberships: [] })
    // The mail server's items read who owns what in it, with the session of the render.
    jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(session)
    return (await adminNavDef.visible(session)).flatMap(group => group.links.map(link => link.key))
}

afterEach(() => { jest.restoreAllMocks() })

describe('the cabin\'s periods in the admin menu', () => {
    test('give one who may only book the cabin no admin menu', async () => {
        expect(await linksFor(['CABIN_USE'])).toEqual([])
    })

    test('are offered to one who administers the cabin', async () => {
        expect(await linksFor(['CABIN_ADMIN'])).toContain('cabin-periods')
    })
})
