import './siteRouter'
import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { ServiceError } from '@/services/error'
import { beforeEach, expect, jest, test } from '@jest/globals'

// Next hands a page its params as the address holds them. The profile is not found, so no page reads on. The
// pages are imported after the mocks.
const mockReadProfile = jest.fn<(args: { params: { username: string } }) => Promise<never>>()
jest.mock('../../src/app/_capabilities/users/serverCapabilities', () => ({
    userServerCapabilities: { readProfile: mockReadProfile },
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
const profilePage = import('@/app/(omegaweb)/users/[username]/page')
const menuLayout = import('@/app/(omegaweb)/users/[username]/layout')
const userPagesLayout = import('@/app/(omegaweb)/users/[username]/(user-pages)/layout')
const settingsPage = import('@/app/(omegaweb)/users/[username]/(user-pages)/settings/page')
const revueProfilePage = import('@/app/(revue)/revue/(static-theme)/users/[username]/page')

const props = {
    params: Promise.resolve({ username: 'bj%C3%B8rn%C3%A5s' }),
    searchParams: Promise.resolve({}),
}

beforeEach(() => {
    mockReadProfile.mockReset()
    mockReadProfile.mockRejectedValue(new ServiceError('NOT FOUND', 'Ingen bruker'))
})

test.each([
    ['the profile', async () => (await profilePage).default(props)],
    ['the layout with the menu of a user\'s pages', async () => (await menuLayout).default({ ...props, children: null })],
    ['the layout of a user\'s pages', async () => (await userPagesLayout).default({ ...props, children: null })],
    ['a page under the profile', async () => (await settingsPage).default(props)],
    ['the profile of the revue', async () => (await revueProfilePage).default(props)],
])('%s finds a user whose name has Norwegian letters', async (_, render) => {
    await expect(render()).rejects.toHaveProperty('digest', expect.stringContaining('404'))

    expect(mockReadProfile.mock.calls).toEqual([[{ params: { username: 'bjørnås' } }]])
})
