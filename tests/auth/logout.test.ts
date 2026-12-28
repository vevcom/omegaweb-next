import { GET as endSession } from '@/app/api/oidc/end-session/route'
import { GET as nextAuthGet, POST as nextAuth } from '@/app/api/auth/[...nextauth]/route'
import { authOptions } from '@/auth/nextAuth/authOptions'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { readSessionToken, sessionFromCookie, startSession } from '@/auth/sso/session'
import { Session } from '@/auth/session/Session'
import { hashAndEncryptPassword } from '@/auth/passwordHash'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { Smorekopp } from '@/services/error'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals'
import * as nextAuthModule from 'next-auth/next'
import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import type { JWT } from 'next-auth/jwt'

const SITE = 'https://omega.ntnu.no'
const CAREER_SITE = 'https://contactor.no'
const AUTH_DOMAIN = 'https://login.omega.ntnu.no'
const SESSION_COOKIE = '__Secure-next-auth.session-token'
const secret = process.env.NEXTAUTH_SECRET ?? ''
const CSRF_TOKEN = 'csrf'
const csrfCookie = `${CSRF_TOKEN}|${createHash('sha256').update(`${CSRF_TOKEN}${secret}`).digest('hex')}`

const withAuthDomain = DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
    'contactor.no': { site: 'CAREERS', main: true },
    'login.omega.ntnu.no': { auth: true },
})

let mockRequest = new NextRequest(SITE)

// NextAuth's route reads the request's headers and cookies from next/headers, which Next only fills
// for a request it serves itself.
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(mockRequest.headers),
    cookies: () => Promise.resolve(mockRequest.cookies),
}))

const requestTo = (url: string, cookies: Record<string, string> = {}, body?: URLSearchParams) => new NextRequest(url, {
    method: body ? 'POST' : 'GET',
    body,
    headers: {
        host: new URL(url).host,
        'x-forwarded-proto': 'https',
        cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; '),
    },
})

async function cookieOf(token: JWT) {
    const encode = authOptions.jwt?.encode
    if (!encode) throw new Error('authOptions has no jwt encoder')
    return encode({ token, secret })
}

const isSignedIn = async (origin: string, cookie: string) =>
    await readSessionToken(requestTo(origin, { [SESSION_COOKIE]: cookie })) !== null

/** What `signOut` of next-auth/react sends to the domain the visitor is on. */
async function signOutOn(origin: string, cookie: string, sentCsrfToken = CSRF_TOKEN): Promise<Response> {
    mockRequest = requestTo(`${origin}/api/auth/signout`, {
        [SESSION_COOKIE]: cookie,
        '__Host-next-auth.csrf-token': csrfCookie,
    }, new URLSearchParams({ csrfToken: sentCsrfToken, json: 'true' }))
    return nextAuth(mockRequest, { params: Promise.resolve({ nextauth: ['signout'] }) })
}

const endSessionOn = async (cookie: string) => endSession(requestTo(
    `${AUTH_DOMAIN}/api/oidc/end-session?post_logout_redirect_uri=${encodeURIComponent(CAREER_SITE)}`,
    { [SESSION_COOKIE]: cookie },
))

/** Does something while the login sessions can be neither read nor written. */
async function withoutLoginSessions<Result>(act: () => Promise<Result>): Promise<Result> {
    await prisma.$executeRaw`ALTER TABLE "LoginSession" RENAME TO "LoginSessionAway"`
    try {
        return await act()
    } finally {
        await prisma.$executeRaw`ALTER TABLE "LoginSessionAway" RENAME TO "LoginSession"`
    }
}

let counter = 0
let companyId: number

async function createUser() {
    const username = `utlogging-${++counter}`
    return prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
}

function createCompanyUser(passwordHash: string) {
    return prisma.companyUser.create({
        data: {
            companyId,
            email: `utlogging-bedrift-${++counter}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash } },
        },
    })
}

beforeAll(async () => {
    DomainContext.configure(withAuthDomain)
    companyId = (await prisma.company.create({ data: { name: 'Utlogging AS', description: '' } })).id
})
afterAll(() => DomainContext.configure(testDomainConfig))

const logIn = async (userId: number) => loginOf(await sessionTokenOf(userId, 'credentials'))

/** One login: the cookie of the auth domain, and those of the two sites the visitor went on to from it. */
async function loginOf(token: JWT) {
    const onSite = async (origin: string) => {
        const response = NextResponse.json({})
        await startSession(response, requestTo(origin), token)
        return response.cookies.get(SESSION_COOKIE)?.value ?? ''
    }
    return {
        sid: token.sid,
        cookies: [
            [AUTH_DOMAIN, await cookieOf(token)],
            [SITE, await onSite(SITE)],
            [CAREER_SITE, await onSite(CAREER_SITE)],
        ] as const,
    }
}

const signedInOn = ({ cookies }: Awaited<ReturnType<typeof logIn>>) =>
    Promise.all(cookies.map(([origin, cookie]) => isSignedIn(origin, cookie)))

describe('a logout', () => {
    test('on a site ends that login on every site, and no other login of the user', async () => {
        const user = await createUser()
        const [here, onAnotherDevice] = [await logIn(user.id), await logIn(user.id)]
        // A token the browser was given earlier in the same login.
        const earlier = await cookieOf({ ...await sessionTokenOf(user.id, 'credentials'), sid: here.sid })
        expect(await signedInOn(here)).toEqual([true, true, true])

        const response = await signOutOn(SITE, here.cookies[1][1])

        expect(response.headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=;`)
        expect(await signedInOn(here)).toEqual([false, false, false])
        expect(await isSignedIn(SITE, earlier)).toBe(false)
        expect(await signedInOn(onAnotherDevice)).toEqual([true, true, true])
    })

    test('of a company user on the career site ends that login on every site', async () => {
        const companyUser = await createCompanyUser('x')
        const login = await loginOf(await companySessionTokenOf(companyUser.id))
        expect(await signedInOn(login)).toEqual([true, true, true])
        await signOutOn(CAREER_SITE, login.cookies[2][1])
        expect(await signedInOn(login)).toEqual([false, false, false])
    })

    test('at the end session endpoint ends the login, clears the cookie and sends the visitor on', async () => {
        const login = await logIn((await createUser()).id)
        const logOut = async (cookie = login.cookies[0][1]) => {
            const response = await endSessionOn(cookie)
            expect(response.headers.get('location')).toMatch(CAREER_SITE)
            expect(response.headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=;`)
        }
        await logOut()
        expect(await signedInOn(login)).toEqual([false, false, false])
        // One who is logged out already is sent on alike, and so is one whose cookie is not ours.
        await logOut()
        await logOut('no token of ours')
    })

    test('on a site that cannot end the login fails and leaves the cookie, and can be done again', async () => {
        const login = await logIn((await createUser()).id)
        const [, [, cookie]] = login.cookies

        const failed = await withoutLoginSessions(() => signOutOn(SITE, cookie))
        expect(failed.status).toBe(500)
        expect(failed.headers.get('set-cookie')).toBeNull()
        // What makes `signOut` of next-auth/react throw, by which the logout page knows.
        await expect(failed.json()).rejects.toThrow('is not valid JSON')
        expect(await signedInOn(login)).toEqual([true, true, true])

        expect((await signOutOn(SITE, cookie)).headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=;`)
        expect(await signedInOn(login)).toEqual([false, false, false])
    })

    test('at the end session endpoint that cannot end the login fails alike, and can be done again', async () => {
        const login = await logIn((await createUser()).id)
        const [[, cookie]] = login.cookies

        const failed = await withoutLoginSessions(() => endSessionOn(cookie))
        expect(failed.status).toBe(500)
        expect(failed.headers.get('set-cookie')).toBeNull()
        expect(await signedInOn(login)).toEqual([true, true, true])

        expect((await endSessionOn(cookie)).headers.get('location')).toMatch(CAREER_SITE)
        expect(await signedInOn(login)).toEqual([false, false, false])
    })

    test('on a site without the right csrf token ends nothing, and is told so only with a cookie of a login', async () => {
        const login = await logIn((await createUser()).id)

        const refused = await signOutOn(SITE, login.cookies[1][1], 'another')
        expect(refused.status).toBe(500)
        expect(refused.headers.get('set-cookie')).toBeNull()
        await expect(refused.json()).rejects.toThrow('is not valid JSON')
        expect(await signedInOn(login)).toEqual([true, true, true])

        expect((await signOutOn(SITE, 'no token of ours', 'another')).status).toBe(200)
    })
})

describe('a sign in on the auth domain', () => {
    const PASSWORD = 'et-langt-nok-passord-123'

    /** What `signIn` of next-auth/react sends, from a browser that holds `heldCookie` there. */
    async function signInOn(provider: string, credentials: Record<string, string>, heldCookie: string) {
        mockRequest = requestTo(`${AUTH_DOMAIN}/api/auth/callback/${provider}`, {
            [SESSION_COOKIE]: heldCookie,
            '__Host-next-auth.csrf-token': csrfCookie,
        }, new URLSearchParams({ ...credentials, csrfToken: CSRF_TOKEN, json: 'true' }))
        const response = await nextAuth(mockRequest, { params: Promise.resolve({ nextauth: ['callback', provider] }) })
        return { response, cookie: new NextResponse(null, response).cookies.get(SESSION_COOKIE)?.value ?? '' }
    }

    async function createAccounts() {
        const passwordHash = await hashAndEncryptPassword(PASSWORD)
        const user = await createUser()
        await prisma.credentials.update({ where: { userId: user.id }, data: { passwordHash } })
        const companyUser = await createCompanyUser(passwordHash)
        return {
            user,
            companyUser,
            asUser: ['credentials', { username: user.username, password: PASSWORD }] as const,
            asCompanyUser: ['company-credentials', { email: companyUser.email, password: PASSWORD }] as const,
        }
    }

    test('over a login of another account ends that on every site, whichever kind each is of', async () => {
        const { user, companyUser, asUser, asCompanyUser } = await createAccounts()

        const usersLogin = await logIn(user.id)
        const companyUsers = await signInOn(...asCompanyUser, usersLogin.cookies[0][1])
        expect(await readSessionToken(requestTo(AUTH_DOMAIN, { [SESSION_COOKIE]: companyUsers.cookie })))
            .toMatchObject({ user: null, companyUser: { id: companyUser.id } })
        expect(await signedInOn(usersLogin)).toEqual([false, false, false])

        const companyUsersLogin = await loginOf(await companySessionTokenOf(companyUser.id))
        const users = await signInOn(...asUser, companyUsersLogin.cookies[0][1])
        expect(await readSessionToken(requestTo(AUTH_DOMAIN, { [SESSION_COOKIE]: users.cookie })))
            .toMatchObject({ user: { id: user.id }, companyUser: null })
        expect(await signedInOn(companyUsersLogin)).toEqual([false, false, false])
    })

    test('with Feide over another login ends that on every site', async () => {
        const login = await loginOf(await companySessionTokenOf((await createCompanyUser('x')).id))
        const [[, held]] = login.cookies
        // What NextAuth answers once Feide has said who it is.
        const answer = jest.spyOn(nextAuthModule, 'default').mockResolvedValueOnce(new Response(null, {
            status: 302,
            headers: { location: AUTH_DOMAIN, 'set-cookie': `${SESSION_COOKIE}=another; Path=/; HttpOnly; Secure` },
        }))
        mockRequest = requestTo(`${AUTH_DOMAIN}/api/auth/callback/feide?code=x&state=x`, { [SESSION_COOKIE]: held })

        const response = await nextAuthGet(mockRequest, { params: Promise.resolve({ nextauth: ['callback', 'feide'] }) })
        answer.mockRestore()

        expect(response.headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=another`)
        expect(await signedInOn(login)).toEqual([false, false, false])
    })

    test('that Feide refused stays in the browser when the domain has an app', async () => {
        const refusal = async () => {
            const refused = new Response(null, {
                status: 302,
                headers: { location: '/login?error=UserArchived', 'set-cookie': 'next-auth.state=; Max-Age=0' },
            })
            const answer = jest.spyOn(nextAuthModule, 'default').mockResolvedValue(refused)
            mockRequest = requestTo(`${SITE}/api/auth/callback/feide?code=code`)
            const response = await nextAuthGet(
                mockRequest,
                { params: Promise.resolve({ nextauth: ['callback', 'feide'] }) },
            )
            answer.mockRestore()
            return response
        }
        const withoutApp = await refusal()
        expect(withoutApp.status).toBe(302)
        expect(withoutApp.headers.get('location')).toBe('/login?error=UserArchived')

        DomainContext.configure(DomainConfig.parse({
            'omega.ntnu.no': { site: 'OMEGAWEB', main: true, app: { id: 'no.example.omega' } },
        }))
        try {
            const inBrowser = await refusal()
            expect(inBrowser.status).toBe(200)
            expect(await inBrowser.text()).toContain(`const target = "${SITE}/login?error=UserArchived"`)
            expect(inBrowser.headers.get('set-cookie')).toContain('next-auth.state=;')
        } finally {
            DomainContext.configure(withAuthDomain)
        }
    })

    test('that is refused, or cannot end the login held, leaves that login standing', async () => {
        const { user, asCompanyUser: [provider, credentials] } = await createAccounts()
        const login = await logIn(user.id)
        const [[, held]] = login.cookies

        const refused = await signInOn(provider, { ...credentials, password: 'feil-passord-som-er-langt' }, held)
        expect(refused).toMatchObject({ response: { status: 401 }, cookie: '' })
        expect(await signedInOn(login)).toEqual([true, true, true])

        const end = jest.spyOn(loginSessionOperations.end, 'internalCall')
        end.mockRejectedValueOnce(new Error('no database'))
        const failed = await signInOn(provider, credentials, held)
        end.mockRestore()
        expect(failed).toMatchObject({ response: { status: 500 }, cookie: '' })
        expect(await signedInOn(login)).toEqual([true, true, true])
    })

    test('after a logout elsewhere leaves a site with an older cookie signed out', async () => {
        const { user, asCompanyUser } = await createAccounts()
        const login = await logIn(user.id)
        await signOutOn(CAREER_SITE, login.cookies[2][1])
        const { cookie } = await signInOn(...asCompanyUser, '')

        expect(await isSignedIn(AUTH_DOMAIN, cookie)).toBe(true)
        expect(await isSignedIn(SITE, login.cookies[1][1])).toBe(false)
    })
})

test('reading the session of one who is signed in leaves the login standing on every site', async () => {
    const login = await logIn((await createUser()).id)
    mockRequest = requestTo(`${SITE}/api/auth/session`, { [SESSION_COOKIE]: login.cookies[1][1] })

    const response = await nextAuthGet(mockRequest, { params: Promise.resolve({ nextauth: ['session'] }) })

    // The answer sets the cookie, as a sign-out's does.
    expect(response.headers.get('set-cookie')).toContain(SESSION_COOKIE)
    expect(await signedInOn(login)).toEqual([true, true, true])
})

describe('ending a login session', () => {
    test('is for the session of that login alone, and not one that does not know its own', async () => {
        const user = await createUser()
        const [own, other] = [await logIn(user.id), await logIn(user.id)]
        const session = await sessionFromCookie(requestTo(SITE, { [SESSION_COOKIE]: own.cookies[1][1] }))
        const withoutSid = Session.fromJsObject({ ...session.toJsObject(), sid: undefined })
        const params = { sid: other.sid }

        for (const refused of [session, withoutSid, Session.empty()]) {
            await expect(loginSessionOperations.end({ params, session: refused })).rejects.toThrow(Smorekopp)
            await expect(oidcOperations.endSession({
                params: { ...params, postLogoutRedirectUri: null },
                session: refused,
            })).rejects.toThrow(Smorekopp)
        }
        expect(await signedInOn(other)).toEqual([true, true, true])
    })
})
