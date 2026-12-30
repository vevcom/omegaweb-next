import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

// The session is the test's. Whoever may read a profile has a menu there today, so whether there is one is the
// test's to say too. The page is imported after the mocks.
const mockRequest: { session: AnySession } = { session: testSession({}) }
let mockHasMenu = true
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/app/(omegaweb)/users/[username]/readUserMenu', () => ({
    readUserMenu: () => Promise.resolve({ hasMenu: mockHasMenu }),
}))
const loading = import('@/app/(omegaweb)/users/[username]/(user-pages)/menu/page')

beforeEach(() => {
    mockRequest.session = testSession({})
    mockHasMenu = true
})

describe('the page that is the menu of a user\'s pages', () => {
    test('is shown where there is a menu', async () => {
        await expect(openMenuPage('ola')).resolves.toBeDefined()
    })

    test('sends one with no menu there to the profile', async () => {
        mockHasMenu = false

        await expect(openMenuPage('ola')).rejects.toHaveProperty('digest', expect.stringContaining(';/users/ola;'))
    })

    test('sends the user from «me» to their own, whose address the menu is shown at', async () => {
        const user = await prisma.user.create({
            data: {
                username: 'user-menu-page',
                email: 'user-menu-page@test.test',
                acceptedTerms: new Date(),
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        mockRequest.session = testSession({ user })

        await expect(openMenuPage('me')).rejects.toHaveProperty(
            'digest', expect.stringContaining(';/users/user-menu-page/menu;')
        )
    })

    test('is not found at «me» for a visitor', async () => {
        await expect(openMenuPage('me')).rejects.toHaveProperty('digest', expect.stringContaining('404'))
    })
})

async function openMenuPage(username: string) {
    const { default: page } = await loading
    return page({ params: Promise.resolve({ username }), searchParams: Promise.resolve({}) })
}
