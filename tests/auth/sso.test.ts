import { GET as start } from '@/app/api/sso/start/route'
import { GET as ssoCallback } from '@/app/api/sso/callback/route'
import { GET as authorize } from '@/app/api/oidc/authorize/route'
import { authOptions } from '@/auth/nextAuth/authOptions'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { sessionCookieChunks } from '@/auth/nextAuth/sessionCookie'
import { endSession, readSessionToken, startSession } from '@/auth/sso/session'
import { SSO_DESTINATION_MAX_ENCODED_LENGTH } from '@/auth/sso/constants'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { Smorekopp } from '@/services/error'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { NextRequest, NextResponse } from 'next/server'
import type { JWT } from 'next-auth/jwt'

/** A career site on its own domain, Omega's, and a domain set apart to sign in on. */
const withAuthDomain = DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
    'contactor.no': { site: 'CAREERS', main: true },
    'login.omega.ntnu.no': { auth: true },
})

const SESSION_COOKIE = '__Secure-next-auth.session-token'
const STATE_COOKIE = '__Host-omega-sso'

/** A request as the proxy hands it on: over https, with the host it came to. */
const request = (url: string, cookies: Record<string, string> = {}) => new NextRequest(url, {
    headers: {
        host: new URL(url).host,
        'x-forwarded-proto': 'https',
        cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; '),
    },
})

const location = (response: Response) => new URL(response.headers.get('location') ?? '', 'https://none.invalid')
const cookieOf = (response: NextResponse, name: string) => response.cookies.get(name)?.value

/** A user with a password, since a session from a credentials login is only good while the credentials exist. */
async function createUser(name: string) {
    return prisma.user.create({
        data: {
            username: `test-sso-${name}`,
            email: `test-sso-${name}@test.test`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
}

let counter = 0

async function createCompanyUser() {
    const name = `test-sso-${++counter}`
    const { id } = await prisma.companyUser.create({
        data: {
            company: { create: { name, description: '' } },
            email: `${name}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    return id
}

/** The cookie a user signed in on the auth domain with their password holds. */
async function sessionCookieFor(userId: number) {
    return sessionCookieWith(await sessionTokenOf(userId, 'credentials'))
}

async function sessionCookieWith(token: JWT) {
    const encode = authOptions.jwt?.encode
    if (!encode) throw new Error('no encoder')
    return encode({ token, secret: process.env.NEXTAUTH_SECRET ?? '' })
}

const stands = async (token: JWT) => await decodeSession(await sessionCookieWith(token)) !== null

async function decodeSession(cookie: string) {
    const decode = authOptions.jwt?.decode
    if (!decode) throw new Error('no decoder')
    return decode({ token: cookie, secret: process.env.NEXTAUTH_SECRET ?? '' })
}

/** Goes by the career site's start route, from a browser that holds the one login on the auth domain and the other there. */
async function signInOnSite({ onAuthDomain, onSite, beforeCallback }: {
    onAuthDomain: JWT,
    onSite: JWT,
    beforeCallback?: () => unknown,
}) {
    const held = { [SESSION_COOKIE]: await sessionCookieWith(onSite) }
    const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads', held))
    const back = location(await authorize(request(location(started).href, {
        [SESSION_COOKIE]: await sessionCookieWith(onAuthDomain),
    })))
    await beforeCallback?.()
    return ssoCallback(request(back.href, { ...held, [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '' }))
}

beforeAll(() => DomainContext.configure(withAuthDomain))
afterAll(() => DomainContext.configure(testDomainConfig))
afterEach(async () => {
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-sso-' } } })
    await prisma.company.deleteMany({ where: { name: { startsWith: 'test-sso-' } } })
})

describe('a session too large for one cookie', () => {
    /** A session token of a user with more memberships than one cookie holds. */
    async function largeSessionCookie(userId: number) {
        const encode = authOptions.jwt?.encode
        if (!encode) throw new Error('no encoder')
        const token = await sessionTokenOf(userId, 'credentials')
        // Random, so that compressing the token does not make it small again.
        const padding = Array.from({ length: 400 }, () => Math.random().toString(36).slice(2)).join('')
        return encode({ token: { ...token, padding }, secret: process.env.NEXTAUTH_SECRET ?? '' })
    }

    test('is written in the chunks NextAuth reads, and replaces the cookies of the session before it', async () => {
        const user = await createUser('large')
        const value = await largeSessionCookie(user.id)
        const response = NextResponse.redirect('https://contactor.no/')
        const before = request('https://contactor.no/', { [SESSION_COOKIE]: 'old', [`${SESSION_COOKIE}.7`]: 'older' })

        const chunks = sessionCookieChunks(SESSION_COOKIE, value)
        expect(chunks.length).toBeGreaterThan(1)
        expect(chunks.map(chunk => chunk.name)).toEqual(chunks.map((_, index) => `${SESSION_COOKIE}.${index}`))
        expect(chunks.every(chunk => chunk.value.length <= 4096 - 163)).toBe(true)
        expect(chunks.map(chunk => chunk.value).join('')).toBe(value)
        expect(sessionCookieChunks(SESSION_COOKIE, 'short')).toEqual([{ name: SESSION_COOKIE, value: 'short' }])

        // NextAuth reads the chunks back as the one session.
        const cookies = Object.fromEntries(chunks.map(chunk => [chunk.name, chunk.value]))
        const withChunks = request('https://contactor.no/', cookies)
        expect(await readSessionToken(withChunks)).toMatchObject({ user: { id: user.id } })

        // A session started over one that was held clears what the new one does not use.
        await startSession(response, before, await sessionTokenOf(user.id, 'credentials'))
        expect(response.cookies.get(SESSION_COOKIE)?.value).not.toBe('old')
        expect(response.cookies.get(`${SESSION_COOKIE}.7`)).toMatchObject({ value: '', maxAge: 0 })
    })

    test('is cleared chunk by chunk when the session ends', () => {
        const response = NextResponse.redirect('https://login.omega.ntnu.no/')
        const held = request('https://login.omega.ntnu.no/', {
            [`${SESSION_COOKIE}.0`]: 'first', [`${SESSION_COOKIE}.1`]: 'second', [`${SESSION_COOKIE}.extra`]: 'not ours',
        })
        endSession(response, held)
        for (const name of [SESSION_COOKIE, `${SESSION_COOKIE}.0`, `${SESSION_COOKIE}.1`]) {
            expect(response.cookies.get(name)).toMatchObject({ value: '', maxAge: 0, httpOnly: true, secure: true })
        }
        expect(response.cookies.get(`${SESSION_COOKIE}.extra`)).toBeUndefined()
    })
})

describe('signing in on a site through the auth domain', () => {
    test('the start route remembers the way back and sends the browser to authorize, with PKCE', async () => {
        const response = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        expect(response.status).toBe(307)
        const authorizeUrl = location(response)
        expect(authorizeUrl.origin).toBe('https://login.omega.ntnu.no')
        expect(authorizeUrl.pathname).toBe('/api/oidc/authorize')
        expect(Object.fromEntries(authorizeUrl.searchParams)).toMatchObject({
            response_type: 'code',
            client_id: 'contactor.no',
            redirect_uri: 'https://contactor.no/api/sso/callback',
            scope: 'openid',
            code_challenge_method: 'S256',
            site: 'CAREERS',
            destination: '/career/job-ads',
        })
        expect(authorizeUrl.searchParams.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/)
        expect(cookieOf(response, STATE_COOKIE)).toBeDefined()
        expect(response.cookies.get(STATE_COOKIE))
            .toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
    })

    test('a site that holds another login gets the one just signed in, and the other ends', async () => {
        const [user, companyUserId] = [await createUser('other-login'), await createCompanyUser()]
        const asUser = () => sessionTokenOf(user.id, 'credentials')
        const asCompanyUser = () => companySessionTokenOf(companyUserId)
        for (const [logIn, logInOther] of [[asUser, asCompanyUser], [asCompanyUser, asUser]]) {
            const [held, signedIn] = [await logIn(), await logInOther()]
            const landed = await signInOnSite({ onAuthDomain: signedIn, onSite: held })

            expect(location(landed).href).toBe('https://contactor.no/job-ads')
            expect(await decodeSession(cookieOf(landed, SESSION_COOKIE) ?? ''))
                .toMatchObject({ sid: signedIn.sid, provider: signedIn.provider })
            expect(await stands(held)).toBe(false)
        }
    })

    test('a site that cannot start the login just signed in ends nothing, and nor does one that holds it', async () => {
        const { id: userId } = await createUser('ends-nothing')
        const held = await sessionTokenOf(userId, 'credentials')
        const signedIn = await companySessionTokenOf(await createCompanyUser())

        const end = jest.spyOn(loginSessionOperations.end, 'internalCall')
        const notEnded = await signInOnSite({
            onAuthDomain: signedIn,
            onSite: held,
            beforeCallback: () => end.mockRejectedValueOnce(new Smorekopp('SERVER ERROR')),
        })
        end.mockRestore()
        expect(location(notEnded).href).toBe('https://contactor.no/')
        expect(cookieOf(notEnded, SESSION_COOKIE)).toBeUndefined()
        expect(await stands(held)).toBe(true)
        expect(await stands(signedIn)).toBe(true)

        const refused = await signInOnSite({
            onAuthDomain: signedIn,
            onSite: held,
            beforeCallback: () => loginSessionOperations.end.internalCall({ params: { sid: signedIn.sid } }),
        })
        expect(cookieOf(refused, SESSION_COOKIE)).toBeUndefined()
        expect(await stands(held)).toBe(true)

        await signInOnSite({ onAuthDomain: held, onSite: held })
        expect(await stands(held)).toBe(true)
    })

    test('a redirect goes by the host the browser asked for, not the one the server listens on', async () => {
        const user = await createUser('listening-host')
        // As Next hands a request on: its url names the address the server listens on.
        const onAuthDomain = new NextRequest('http://localhost:3000/api/sso/start?callbackUrl=%2Fapi%2Foidc%2Fjwks', {
            headers: {
                host: 'login.omega.ntnu.no',
                'x-forwarded-proto': 'https',
                cookie: `${SESSION_COOKIE}=${await sessionCookieFor(user.id)}`,
            },
        })
        expect(location(await start(onAuthDomain)).href).toBe('https://login.omega.ntnu.no/api/oidc/jwks')
    })

    test('authorize sends a visitor without a session to the site\'s form, and one with a session back', async () => {
        const user = await createUser('authorize')
        const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        const authorizeUrl = location(started)

        const anonymous = await authorize(request(authorizeUrl.href))
        const form = location(anonymous)
        expect(form.pathname).toBe('/career/login')
        expect(form.searchParams.get('callbackUrl')).toBe(`${authorizeUrl.pathname}${authorizeUrl.search}`)
        expect(form.searchParams.get('destination')).toBe('/career/job-ads')

        const signedIn = await authorize(request(authorizeUrl.href, { [SESSION_COOKIE]: await sessionCookieFor(user.id) }))
        const back = location(signedIn)
        expect(back.origin + back.pathname).toBe('https://contactor.no/api/sso/callback')
        expect(back.searchParams.get('state')).toBe(authorizeUrl.searchParams.get('state'))
        expect(back.searchParams.get('code')).toMatch(/^[A-Za-z0-9_-]{43}$/)
    })

    test('the start route hands on no page too long to carry, so the sign in never fails on it', async () => {
        const pageOfEncodedLength = (length: number) =>
            `/career/${'a'.repeat(length - encodeURIComponent('/career/').length)}`
        const longest = pageOfEncodedLength(SSO_DESTINATION_MAX_ENCODED_LENGTH)
        const tooLong = pageOfEncodedLength(SSO_DESTINATION_MAX_ENCODED_LENGTH + 1)
        const startAt = (page: string) =>
            start(request(`https://contactor.no/api/sso/start?callbackUrl=${encodeURIComponent(page)}`))

        expect(location(await startAt(longest)).searchParams.get('destination')).toBe(longest)
        const without = await startAt(tooLong)
        expect(location(without).searchParams.has('destination')).toBe(false)
        expect(location(without).pathname).toBe('/api/oidc/authorize')
    })

    test('authorize reads a destination given twice by its first value, as every parameter', async () => {
        const authorizeUrl = location(await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer')))
        authorizeUrl.searchParams.delete('destination')
        const formWith = async (...destinations: string[]) => {
            const url = new URL(authorizeUrl)
            destinations.forEach(destination => url.searchParams.append('destination', destination))
            return location(await authorize(request(url.href))).searchParams.get('destination')
        }
        expect(await formWith('/career/first', 'https://evil.example')).toBe('/career/first')
        expect(await formWith('https://evil.example', '/career/second')).toBeNull()
    })

    test('authorize hands the form only a destination of the app, and never sends a code by it', async () => {
        const user = await createUser('destination')
        const authorizeUrl = location(await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer')))
        const forged = ['https://evil.example/career', '//evil.example/career', '/\\evil.example', 'career']
        for (const destination of forged) {
            authorizeUrl.searchParams.set('destination', destination)
            const form = location(await authorize(request(authorizeUrl.href)))
            expect(form.pathname).toBe('/career/login')
            expect(form.searchParams.has('destination')).toBe(false)

            const signedIn = location(await authorize(request(authorizeUrl.href, {
                [SESSION_COOKIE]: await sessionCookieFor(user.id),
            })))
            expect(signedIn.origin + signedIn.pathname).toBe('https://contactor.no/api/sso/callback')
            expect(signedIn.searchParams.has('destination')).toBe(false)
        }
    })

    test('the callback exchanges the code for a session on the site and lands where the visitor was going', async () => {
        const user = await createUser('callback')
        const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        const stateCookie = cookieOf(started, STATE_COOKIE) ?? ''
        const back = location(await authorize(request(location(started).href, {
            [SESSION_COOKIE]: await sessionCookieFor(user.id),
        })))

        const landed = await ssoCallback(request(back.href, { [STATE_COOKIE]: stateCookie }))
        expect(location(landed).href).toBe('https://contactor.no/job-ads')
        const session = cookieOf(landed, SESSION_COOKIE)
        expect(session).toBeDefined()
        expect(landed.cookies.get(SESSION_COOKIE))
            .toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
        expect(landed.cookies.get(STATE_COOKIE)?.value).toBe('')
        const token = await decodeSession(session ?? '')
        expect(token).toMatchObject({ provider: 'credentials', user: { id: user.id, username: user.username } })
        expect(token?.permissions).toBeDefined()

        // The code is spent, and the state cookie has to be this browser's.
        const replayed = await ssoCallback(request(back.href, { [STATE_COOKIE]: stateCookie }))
        expect(location(replayed).href).toBe('https://contactor.no/')
        expect(cookieOf(replayed, SESSION_COOKIE)).toBeUndefined()
        expect((await ssoCallback(request(back.href))).status).toBe(400)
        const otherStart = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer'))
        const other = cookieOf(otherStart, STATE_COOKIE) ?? ''
        expect((await ssoCallback(request(back.href, { [STATE_COOKIE]: other }))).status).toBe(400)
    })

    test('the session on the site is of the login session on the auth domain, and starts while that stands', async () => {
        const user = await createUser('shared')
        const onAuthDomain = await sessionTokenOf(user.id, 'credentials')
        const cookie = await sessionCookieWith(onAuthDomain)
        const issueCode = async () => {
            const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer'))
            const back = location(await authorize(request(location(started).href, { [SESSION_COOKIE]: cookie })))
            return request(back.href, { [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '' })
        }
        const session = cookieOf(await ssoCallback(await issueCode()), SESSION_COOKIE) ?? ''
        expect(await decodeSession(session)).toMatchObject({ sid: onAuthDomain.sid })
        expect(await prisma.loginSession.count({ where: { userId: user.id } })).toBe(1)

        const comesTooLate = await issueCode()
        await prisma.loginSession.update({ where: { id: onAuthDomain.sid }, data: { endedAt: new Date() } })
        const refused = await ssoCallback(comesTooLate)
        expect(location(refused).href).toBe('https://contactor.no/')
        expect(cookieOf(refused, SESSION_COOKIE)).toBeUndefined()
        expect(await decodeSession(session)).toBeNull()
    })

    test('a code the release before issued, which names no login session, starts none', async () => {
        const user = await createUser('without-sid')
        const cookie = await sessionCookieFor(user.id)
        const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        const back = location(await authorize(request(location(started).href, { [SESSION_COOKIE]: cookie })))
        await prisma.oidcAuthorizationCode.updateMany({ where: { userId: user.id }, data: { sid: null } })

        const refused = await ssoCallback(request(back.href, { [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '' }))
        expect(location(refused).href).toBe('https://contactor.no/')
        expect(cookieOf(refused, SESSION_COOKIE)).toBeUndefined()
    })

    test('a company user signed in on the auth domain is signed in on every site, by the same login session', async () => {
        const onAuthDomain = await companySessionTokenOf(await createCompanyUser())
        const cookie = await sessionCookieWith(onAuthDomain)
        for (const site of ['https://contactor.no', 'https://omega.ntnu.no']) {
            const started = await start(request(`${site}/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads`))
            const back = location(await authorize(request(location(started).href, { [SESSION_COOKIE]: cookie })))
            const landed = await ssoCallback(request(back.href, {
                [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '',
            }))

            const token = await decodeSession(cookieOf(landed, SESSION_COOKIE) ?? '')
            expect(token).toMatchObject({
                sid: onAuthDomain.sid,
                provider: 'company-credentials',
                user: null,
                companyUser: onAuthDomain.companyUser,
                memberships: [],
            })
        }
    })

    test('a company user sent by the webmail or the chat goes back to it refused, with no login form', async () => {
        const cookie = await sessionCookieWith(await companySessionTokenOf(await createCompanyUser()))
        const clients = [
            ['mail.omegaweb.localhost', 'http://mail.omegaweb.localhost:8081/en/auth/callback'],
            [
                'account.chat.localhost',
                'http://account.chat.localhost:8091/upstream/callback/000000000000000000000VEVEN',
            ],
        ]
        for (const [clientId, redirectUri] of clients) {
            const authorizeUrl = new URL('https://login.omega.ntnu.no/api/oidc/authorize')
            authorizeUrl.search = new URLSearchParams({
                response_type: 'code', client_id: clientId, redirect_uri: redirectUri, scope: 'openid', state: 'theirs',
                code_challenge: 'x'.repeat(43), code_challenge_method: 'S256',
            }).toString()
            const back = location(await authorize(request(authorizeUrl.href, { [SESSION_COOKIE]: cookie })))
            expect(back.origin + back.pathname).toBe(redirectUri)
            expect(Object.fromEntries(back.searchParams)).toMatchObject({ error: 'access_denied', state: 'theirs' })
            expect(back.searchParams.has('code')).toBe(false)
        }
    })

    test('a code whose login is not one its login session\'s account signs in with starts no session', async () => {
        const user = await createUser('other-kind')
        const logins = [
            [await sessionTokenOf(user.id, 'credentials'), 'company-credentials'],
            [await companySessionTokenOf(await createCompanyUser()), 'credentials'],
        ] as const
        for (const [token, provider] of logins) {
            const cookie = await sessionCookieWith(token)
            const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
            const back = location(await authorize(request(location(started).href, { [SESSION_COOKIE]: cookie })))
            await prisma.oidcAuthorizationCode.updateMany({ where: { sid: token.sid }, data: { provider } })

            const refused = await ssoCallback(request(back.href, {
                [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '',
            }))
            expect(location(refused).href).toBe('https://contactor.no/')
            expect(cookieOf(refused, SESSION_COOKIE)).toBeUndefined()
        }
    })

    test('a refused sign in lands on the frontpage, signed out', async () => {
        const started = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        const state = location(started).searchParams.get('state') ?? ''
        const url = `https://contactor.no/api/sso/callback?error=server_error&state=${state}`
        const refused = await ssoCallback(request(url, { [STATE_COOKIE]: cookieOf(started, STATE_COOKIE) ?? '' }))
        expect(location(refused).href).toBe('https://contactor.no/')
        expect(cookieOf(refused, SESSION_COOKIE)).toBeUndefined()
    })

    test('on the auth domain the start route goes on with a session and to the form without one', async () => {
        const user = await createUser('on-auth')
        const authorizeUrl = location(await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer')))
        const here = `${authorizeUrl.pathname}${authorizeUrl.search}`
        const url = `https://login.omega.ntnu.no/api/sso/start?callbackUrl=${encodeURIComponent(here)}`

        const withSession = await start(request(url, { [SESSION_COOKIE]: await sessionCookieFor(user.id) }))
        expect(location(withSession).href).toBe(`https://login.omega.ntnu.no${here}`)

        // An app-wide callback names no site, so the form is Omega's; authorize itself picks the site's.
        const without = await start(request(url))
        expect(location(without).pathname).toBe('/login')
        expect(location(without).searchParams.get('callbackUrl')).toBe(here)
    })

    test('a page\'s sign in started on the dedicated auth domain is handed to the domain the page is on', async () => {
        const response = await start(request('https://login.omega.ntnu.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads'))
        expect(location(response).href).toBe('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer%2Fjob-ads')
        const omega = await start(request('https://login.omega.ntnu.no/api/sso/start?callbackUrl=%2Fusers%2Fme'))
        expect(location(omega).href).toBe('https://omega.ntnu.no/api/sso/start?callbackUrl=%2Fusers%2Fme')
    })

    test('without a dedicated auth domain, Omega\'s domain signs in with its own form and needs no code', async () => {
        DomainContext.configure(DomainConfig.parse({
            'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
            'contactor.no': { site: 'CAREERS', main: true },
        }))
        try {
            const user = await createUser('fallback')
            const without = await start(request('https://omega.ntnu.no/api/sso/start?callbackUrl=%2Fusers%2Fme'))
            expect(location(without).href).toBe('https://omega.ntnu.no/login?callbackUrl=%2Fusers%2Fme')
            const withSession = await start(request('https://omega.ntnu.no/api/sso/start?callbackUrl=%2Fusers%2Fme', {
                [SESSION_COOKIE]: await sessionCookieFor(user.id),
            }))
            expect(location(withSession).href).toBe('https://omega.ntnu.no/users/me')
            // The career site still signs in through Omega's domain.
            const career = await start(request('https://contactor.no/api/sso/start?callbackUrl=%2Fcareer'))
            expect(location(career).origin).toBe('https://omega.ntnu.no')
        } finally {
            DomainContext.configure(withAuthDomain)
        }
    })
})
