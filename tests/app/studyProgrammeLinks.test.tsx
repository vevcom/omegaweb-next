import './siteRouter'
import './requestHeaders'
import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import settingsPage from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/page'
import ServiceErrorView from '@/components/ServiceErrorView/ServiceErrorView'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { isValidElement } from 'react'
import type { Permission } from '@/prisma-generated-pn-types'

let administrator: Awaited<ReturnType<typeof insertTestUser>>
let member: Awaited<ReturnType<typeof insertTestUser>>

beforeAll(async () => {
    administrator = await insertTestUser('programmeadmin', { acceptedTerms: new Date() })
    member = await insertTestUser('programmemember', { acceptedTerms: new Date() })
})

afterEach(() => { jest.restoreAllMocks() })

const cases: { holding: string, permissions: Permission[], offered: boolean }[] = [
    { holding: 'the administering permission alone', permissions: ['STUDY_PROGRAMME_ADMIN'], offered: false },
    { holding: 'the reading permission alone', permissions: ['STUDY_PROGRAMME_USE'], offered: false },
    { holding: 'both', permissions: ['STUDY_PROGRAMME_ADMIN', 'STUDY_PROGRAMME_USE'], offered: true },
]

describe.each(cases)('one holding $holding', ({ permissions, offered }) => {
    test(`is offered the settings of another user, and let in: ${offered}`, async () => {
        const session = sessionWith([...permissions, 'USERS_USE'])
        const items = await userNavDef({ username: member.username, userId: member.id }).settings.visible(session)

        expect(items.some(({ key }) => key === 'settings')).toBe(offered)
        expect(await opensSettingsOf(member.username)).toBe(offered)
    })

    test('opens their own settings', async () => {
        sessionWith(permissions)
        expect(await opensSettingsOf(administrator.username)).toBe(true)
    })

    test(`is offered the study programmes in the admin menu: ${offered}`, async () => {
        const groups = await adminNavDef.visible(sessionWith(permissions))
        const keys = groups.flatMap(({ links }) => links.map(({ key }) => key))

        expect(keys.includes('study-programmes')).toBe(offered)
    })
})

function sessionWith(permissions: Permission[]) {
    const session = testSession({ user: administrator, permissions })
    jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(session)
    return session
}

async function opensSettingsOf(username: string) {
    const page = await settingsPage({ params: Promise.resolve({ username }), searchParams: Promise.resolve({}) })
    return !(isValidElement(page) && page.type === ServiceErrorView)
}
