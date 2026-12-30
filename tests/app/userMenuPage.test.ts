import './siteRouter'
import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { describe, expect, jest, test } from '@jest/globals'

// The session is a visitor's. Whoever may read a profile has a menu there today, so whether there is one is the
// test's to say. The page is imported after the mocks.
let mockHasMenu = true
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
jest.mock('../../src/app/(omegaweb)/users/[username]/readUserMenu', () => ({
    readUserMenu: () => Promise.resolve({ hasMenu: mockHasMenu }),
}))
const loading = import('@/app/(omegaweb)/users/[username]/(user-pages)/menu/page')

describe('the page that is the menu of a user\'s pages', () => {
    test('is shown where there is a menu', async () => {
        mockHasMenu = true

        await expect(openMenuPage('ola')).resolves.toBeDefined()
    })

    test('sends one with no menu there to the profile', async () => {
        mockHasMenu = false

        await expect(openMenuPage('ola')).rejects.toHaveProperty('digest', expect.stringContaining(';/users/ola;'))
    })
})

async function openMenuPage(username: string) {
    const { default: page } = await loading
    return page({ params: Promise.resolve({ username }), searchParams: Promise.resolve({}) })
}
