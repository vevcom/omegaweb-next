import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const mockRequest: { session: AnySession } = { session: testSession({}) }

// The session is the test's. The pages are imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
const editProfilePage = import('@/app/(omegaweb)/users/[username]/(user-pages)/edit-profile/page')
const settingsPage = import('@/app/(omegaweb)/users/[username]/(user-pages)/settings/page')
const managePage = import('@/app/(omegaweb)/users/[username]/(user-pages)/manage/page')

const settingsKeys = ['edit-profile', 'settings', 'manage']
const settingsTitles = ['Rediger profil', 'Personalia', 'Administrer bruker']

let member: UserFiltered
let other: UserFiltered

beforeAll(async () => {
    member = await createUser('user-menu-member')
    other = await createUser('user-menu-other')
})

type Viewer = { viewer: string, isMember?: boolean, permissions: Permission[], opened: string[] }

const viewers: Viewer[] = [
    { viewer: 'the user', isMember: true, permissions: ['USERS_USE'], opened: ['Rediger profil', 'Personalia'] },
    { viewer: 'another member', permissions: ['USERS_USE'], opened: [] },
    {
        viewer: 'an administrator of users',
        permissions: ['USERS_USE', 'USERS_ADMIN'],
        opened: ['Rediger profil', 'Personalia', 'Administrer bruker'],
    },
    {
        viewer: 'an administrator of classes',
        permissions: ['USERS_USE', 'CLASS_ADMIN'],
        opened: ['Administrer bruker'],
    },
    {
        viewer: 'an administrator of study programmes',
        permissions: ['USERS_USE', 'STUDY_PROGRAMME_USE', 'STUDY_PROGRAMME_ADMIN'],
        opened: ['Administrer bruker'],
    },
]

describe.each(viewers)('of the pages with a user\'s settings, $viewer', ({ isMember, permissions, opened }) => {
    const sessionOfViewer = () => testSession({ user: isMember ? member : other, permissions })

    test(`is offered in the menu: ${opened.join(', ') || 'none'}`, async () => {
        const nav = userNavDef({ username: member.username, userId: member.id })
        const links = await nav.settings.visible(sessionOfViewer())

        expect(links.filter(link => settingsKeys.includes(link.key)).map(link => link.name)).toEqual(opened)
    })

    test('may open those and no other', async () => {
        mockRequest.session = sessionOfViewer()

        expect(await titlesOfSettingsPages()).toEqual(
            settingsTitles.map(title => (opened.includes(title) ? title : 'Feil'))
        )
    })
})

test('a visitor is sent to the login from each of the pages with a user\'s settings', async () => {
    mockRequest.session = testSession({})

    for (const loading of [editProfilePage, settingsPage, managePage]) {
        const { default: page } = await loading
        await expect(page(propsOf(member.username))).rejects.toHaveProperty(
            'digest', expect.stringContaining('/api/sso/start?callbackUrl=')
        )
    }
})

/** The title of each page, which is «Feil» where the session is refused. */
async function titlesOfSettingsPages() {
    const titles = []
    // One at a time, since the first read of a user writes the membership they lack.
    for (const loading of [editProfilePage, settingsPage, managePage]) {
        const { generateMetadata } = await loading
        titles.push((await generateMetadata(propsOf(member.username))).title)
    }
    return titles
}

function propsOf(username: string) {
    return { params: Promise.resolve({ username }), searchParams: Promise.resolve({}) }
}

function createUser(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}
