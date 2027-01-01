import './siteRouter'
import { Session } from '@/auth/session/Session'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { insertTestUser } from 'tests/users'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'

// The session and the address are the test's. The pages are imported after the mocks.
const mockRequest: { session: AnySession, path: string } = { session: Session.empty(), path: '/' }
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers({ host: 'omega.ntnu.no', 'x-current-path': mockRequest.path })),
    cookies: () => Promise.resolve({ getAll: () => [] }),
}))

const userFolder = resolve(process.cwd(), 'src/app/(omegaweb)/users/[username]')
/** Every page of a user, by its address under the user, and the layout around all but the profile. */
const servedFiles = readdirSync(userFolder, { recursive: true, encoding: 'utf8' })
    .filter(file => /(^|\/)(page|layout)\.tsx$/.test(file))
    .map(file => ({ file, address: addressUnderUser(dirname(file)) }))

let user: UserFiltered

beforeAll(async () => {
    user = await insertTestUser('bjørn $& 50%', { acceptedTerms: new Date() })
})

test('the pages of a user are found', () => {
    expect(servedFiles.map(({ address }) => address))
        .toEqual(expect.arrayContaining(['', '/settings', '/account/transactions']))
})

describe.each(servedFiles)('/users/me$address, of $file', ({ file, address }) => {
    const path = `/users/me${address}?archived=true`

    test('sends a user to the same page of their own, with what the address asks of it', async () => {
        const session = Session.fromJsObject({ user, permissions: [], memberships: [] })
        expect(await redirectOf(file, path, session)).toBe(`${userRoutes.user(user).href}${address}?archived=true`)
    })

    test('asks a visitor to sign in, and comes back to it', async () => {
        expect(await redirectOf(file, path, Session.empty()))
            .toBe(`/api/sso/start?callbackUrl=${encodeURIComponent(path)}`)
    })

    test('sends a company user to the frontpage, and not to the login they came from', async () => {
        const companyUser = {
            id: 1,
            email: 'kari@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id: 1, name: 'Bedrift AS' },
        }
        const session = Session.fromJsObject({ user: null, companyUser, permissions: [], memberships: [] })
        expect(await redirectOf(file, path, session)).toBe('/')
    })
})

/** The address of a folder under that of the user: '/settings' of '(user-pages)/settings', and '' of the user's own. */
function addressUnderUser(folder: string) {
    return folder.split('/').filter(name => name !== '.' && !name.startsWith('(')).map(name => `/${name}`).join('')
}

/** Where a page or a layout sends the one who asks for it at the path, which `redirect` of Next throws. */
async function redirectOf(file: string, path: string, session: AnySession): Promise<string | undefined> {
    mockRequest.session = session
    mockRequest.path = path
    const served: unknown = await import(resolve(userFolder, file))
    if (!isServed(served)) throw new Error(`${file} exports no page and no layout`)
    const thrown: unknown = await served.default({
        params: Promise.resolve({ username: 'me' }),
        searchParams: Promise.resolve({}),
        children: null,
    }).then(() => null, (error: unknown) => error)
    const digest = typeof thrown === 'object' && thrown !== null && 'digest' in thrown ? String(thrown.digest) : ''
    return /^NEXT_REDIRECT;\w+;(.*);\d+;$/.exec(digest)?.[1]
}

function isServed(module: unknown): module is { default: (props: object) => Promise<unknown> } {
    return typeof module === 'object' && module !== null && 'default' in module && typeof module.default === 'function'
}
