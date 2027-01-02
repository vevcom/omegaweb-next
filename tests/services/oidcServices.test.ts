import { GET as authorize } from '@/app/api/oidc/authorize/route'
import { POST as tokenEndpoint } from '@/app/api/oidc/token/route'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { oidcServiceOperations } from '@/services/auth/oidc/services/operations'
import { isPostLogoutRedirectUri, oidcClientOf } from '@/services/auth/oidc/clients'
import { OmegaJWTAudienceFields } from '@/lib/jwt/constants'
import { oidcLib } from '@/services/auth/oidc/lib'
import { OIDC_CHAT_ACCOUNT_SCOPE, OIDC_MAIL_SCOPE } from '@/services/auth/oidc/scopeNames'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { userOperations } from '@/services/users/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { Site } from '@/lib/sites/site'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { decode } from 'jsonwebtoken'
import { NextRequest } from 'next/server'
import { z } from 'zod'
import { createHash, randomBytes } from 'node:crypto'
import type { AnySession } from '@/auth/session/Session'

const ISSUER = 'https://omega.ntnu.no'
const SITE_CLIENT = 'omega.ntnu.no'
const CLIENT = 'test-service.example'
const REDIRECT_URI = 'https://test-service.example/callback'

const hashOf = (value: string) => createHash('sha256').update(value).digest('base64url')

const admin = Session.fromJsObject({ user: null, permissions: ['OIDC_ADMIN'], memberships: [] })

const newService = {
    name: 'Testtjenesten',
    clientId: CLIENT,
    redirectUris: [REDIRECT_URI],
    scopes: ['openid', 'profile', 'email'] satisfies ('openid' | 'profile' | 'email')[],
    withSecret: false,
}

type NewService = typeof newService

const create = (overrides: Partial<NewService> = {}, session: AnySession = admin) =>
    oidcServiceOperations.create({ data: { ...newService, ...overrides }, session })

async function createWithSecret() {
    const { secret } = await create({ withSecret: true })
    if (secret === null) throw new Error('The service was given no secret')
    return secret
}

const stored = () => prisma.oidcService.findUniqueOrThrow({ where: { clientId: CLIENT } })

let user: { id: number, sid: string, session: AnySession }

beforeEach(async () => {
    const { id } = await prisma.user.create({
        data: {
            username: 'test-oidc-services',
            email: 'test-oidc-services@test.test',
            firstname: 'Ola',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    const { sid } = await loginSessionOperations.internal.start.internalCall({ data: { userId: id } })
    const readUser = await userOperations.read.internalCall({ params: { id } })
    user = { id, sid, session: Session.fromJsObject({ user: readUser, permissions: [], memberships: [], sid }) }
})

afterEach(async () => {
    await prisma.oidcService.deleteMany()
    await prisma.user.deleteMany({ where: { username: 'test-oidc-services' } })
    await prisma.company.deleteMany({ where: { name: 'test-oidc-services' } })
})

/** A code as the browser brings it back to the service, with the verifier the service kept. */
async function newCode(overrides: { clientId?: string, redirectUri?: string, scope?: string } = {}) {
    const verifier = randomBytes(32).toString('base64url')
    const { code } = await oidcOperations.issueCode({
        params: {
            clientId: CLIENT,
            redirectUri: REDIRECT_URI,
            responseType: 'code',
            scope: 'openid profile email',
            state: 'state-1',
            nonce: 'nonce-1',
            codeChallenge: hashOf(verifier),
            codeChallengeMethod: 'S256',
            provider: 'credentials',
            sid: user.sid,
            ...overrides,
        },
        session: user.session,
    })
    return { code, code_verifier: verifier }
}

type TokenRequest = { form?: Record<string, string>, basic?: [string, string], authorization?: string, leaveOut?: string[] }

/** A token or an error, whose tokens are then empty. */
const tokenAnswer = z.object({
    scope: z.string().default(''),
    id_token: z.string().default(''),
    access_token: z.string().default(''),
}).passthrough()

/** What the token endpoint answers, asked over http as a service asks it. */
async function askForToken({ form = {}, basic, authorization, leaveOut = [] }: TokenRequest) {
    const body = new URLSearchParams({
        grant_type: 'authorization_code', client_id: CLIENT, redirect_uri: REDIRECT_URI, ...form,
    })
    leaveOut.forEach(name => body.delete(name))
    const header = basic ? basicHeader(...basic) : authorization
    const response = await tokenEndpoint(new NextRequest(`${ISSUER}/api/oidc/token`, {
        method: 'POST',
        body,
        headers: { host: SITE_CLIENT, 'x-forwarded-proto': 'https', ...(header ? { authorization: header } : {}) },
    }))
    return {
        status: response.status,
        challenge: response.headers.get('www-authenticate'),
        body: tokenAnswer.parse(await response.json()),
    }
}

function basicHeader(id: string, secret: string) {
    return `Basic ${btoa(`${encodeURIComponent(id)}:${encodeURIComponent(secret)}`)}`
}

const given = { status: 200, body: { token_type: 'Bearer' } }
const invalidGrant = { status: 400, body: { error: 'invalid_grant' } }
const invalidClient = { status: 400, challenge: null, body: { error: 'invalid_client' } }
const invalidClientByHeader = { status: 401, challenge: `Basic realm="${ISSUER}"`, body: { error: 'invalid_client' } }
const invalidRequest = { status: 400, body: { error: 'invalid_request' } }

const refused = (call: Promise<unknown>, errorCode: string) => expect(call).rejects.toMatchObject({ errorCode })

describe('the services made on the site', () => {
    test('are for OIDC_ADMIN alone, in every operation', async () => {
        await createWithSecret()
        const { id, secretHash } = await stored()
        for (const [session, errorCode] of [
            [Session.empty(), 'UNAUTHENTICATED'],
            [user.session, 'UNAUTHORIZED'],
            [Session.fromJsObject({
                user: null, permissions: ['PERMISSION_ADMIN', 'APIKEY_ADMIN', 'MAILSERVER_ADMIN'], memberships: [],
            }), 'UNAUTHENTICATED'],
        ] as const) {
            await refused(create({ clientId: 'other.example' }, session), errorCode)
            await refused(oidcServiceOperations.update({
                params: { id }, data: { name: 'Endret', redirectUris: [REDIRECT_URI], scopes: ['openid'] }, session,
            }), errorCode)
            await refused(oidcServiceOperations.renewSecret({ params: { id }, session }), errorCode)
            await refused(oidcServiceOperations.destroy({ params: { id }, session }), errorCode)
            await refused(oidcServiceOperations.readAll({ session }), errorCode)
            await refused(oidcServiceOperations.readSpecial({ session }), errorCode)
        }
        expect(await prisma.oidcService.findMany())
            .toEqual([expect.objectContaining({ name: 'Testtjenesten', secretHash })])
    })

    test('have a client id no special service has, which has its id whatever the table holds', async () => {
        for (const clientId of [
            SITE_CLIENT, 'OMEGA.ntnu.no', 'mail.omegaweb.localhost', 'MAIL.omegaweb.localhost',
            'account.chat.localhost', 'Account.chat.localhost',
        ]) {
            await refused(create({ clientId }), 'DUPLICATE')
        }
        expect(await prisma.oidcService.count()).toBe(0)

        await prisma.oidcService.create({
            data: {
                name: 'Etterligning', clientId: SITE_CLIENT, redirectUris: ['https://evil.example/'], scopes: ['openid'],
            },
        })
        const client = await oidcClientOf(SITE_CLIENT)
        expect(client?.acceptsRedirectUri('https://evil.example/')).toBe(false)
        expect(client?.acceptsRedirectUri(`${ISSUER}/api/sso/callback`)).toBe(true)
        await refused(newCode({ clientId: SITE_CLIENT, redirectUri: 'https://evil.example/' }), 'BAD PARAMETERS')
    })

    test('have a client id of their own, of a plain form, that no change touches', async () => {
        await create()
        await refused(create(), 'DUPLICATE')
        for (const clientId of ['', 'a b', 'a:b', 'a/b', 'blåbær', 'a%20', 'a'.repeat(101)]) {
            await refused(create({ clientId }), 'BAD DATA')
        }
        // The audiences of our other tokens, which one of the service's would be taken for.
        for (const clientId of [...OmegaJWTAudienceFields, 'OmegaId']) {
            await refused(create({ clientId }), 'BAD DATA')
        }
        const { id } = await stored()
        const data = { ...newService, name: 'Nytt navn', clientId: 'other', secretHash: 'x' }
        await oidcServiceOperations.update({ params: { id }, data, session: admin })
        expect(await stored()).toMatchObject({ name: 'Nytt navn', clientId: CLIENT, secretHash: null })
    })

    test.each([
        'https://service.example/callback', 'https://service.example', 'https://service.example:8443/a?b=c',
        'http://localhost/callback', 'http://localhost:4000/callback',
    ])('take the code at %s', uri => {
        expect(oidcLib.isCallbackAddress(uri)).toBe(true)
    })

    test.each([
        'http://service.example/callback', 'http://127.0.0.1/callback', 'http://localhost.evil.example/',
        'http://service.localhost/', 'https://service.example/callback#', 'https://service.example/#x',
        'https://user@service.example/', 'https://user:pass@service.example/', 'https://@service.example/',
        'https://service.example\\@evil.example/', 'https://service.example/a/../b', 'https://SERVICE.example/',
        'https://service.example/a b', 'https://service.example/\ncallback', 'service.example', '//service.example/',
        'custom:/callback', 'data:text/html,x',
    ])('take no code at %j', async uri => {
        expect(oidcLib.isCallbackAddress(uri)).toBe(false)
        await refused(create({ redirectUris: [REDIRECT_URI, uri] }), 'BAD DATA')
    })

    test('have at least one callback address, each held once, and the blank lines of a form are none', async () => {
        await refused(create({ redirectUris: ['', ' '] }), 'BAD DATA')
        await create({ redirectUris: [` ${REDIRECT_URI} `, '', REDIRECT_URI] })
        expect((await stored()).redirectUris).toEqual([REDIRECT_URI])
    })

    test('have at most 20 callback addresses of at most 1000 characters', async () => {
        const addresses = (count: number) => Array.from({ length: count }, (_, i) => `${REDIRECT_URI}/${i}`)
        const ofLength = (length: number) => `${REDIRECT_URI}/`.padEnd(length, 'a')
        await refused(create({ redirectUris: addresses(21) }), 'BAD DATA')
        await refused(create({ redirectUris: [ofLength(1001)] }), 'BAD DATA')
        await create({ redirectUris: [...addresses(19), ofLength(1000)] })
        expect((await stored()).redirectUris).toHaveLength(20)
    })

    test('are read without their secret, which only the answer that made it holds', async () => {
        const secret = await createWithSecret()
        expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/)
        const { id, secretHash } = await stored()
        expect(secretHash).toBe(hashOf(secret))
        const [read, ...others] = await oidcServiceOperations.readAll({ session: admin })
        expect(others).toEqual([])
        expect(read).toEqual({
            id,
            name: 'Testtjenesten',
            clientId: CLIENT,
            redirectUris: [REDIRECT_URI],
            scopes: newService.scopes,
            roles: [],
            hasSecret: true,
        })
    })

    test('stand beside the special ones, which are told only where they are set up', async () => {
        const special = await oidcServiceOperations.readSpecial({ session: admin })
        expect(special.map(({ name, clients }) => [name, clients.map(({ clientId }) => clientId)])).toEqual([
            ['Webmailen', ['mail.omegaweb.localhost']],
            ['Chatten', ['account.chat.localhost']],
            ['Statussiden', ['status.localhost']],
            ['Nettsidene', [SITE_CLIENT]],
        ])
        expect(special[2]).toEqual({
            name: 'Statussiden',
            scopes: ['openid', 'roles'],
            roles: ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'],
            clients: [{
                clientId: 'status.localhost',
                callbackAddress: 'http://status.localhost:4031/api/sign-in/callback',
            }],
        })
        expect(special[3]).toEqual({
            name: 'Nettsidene',
            scopes: ['openid', 'profile', 'email'],
            roles: [],
            clients: [{ clientId: SITE_CLIENT, callbackAddress: `${ISSUER}/api/sso/callback` }],
        })
    })
})

describe('a service the code declares', () => {
    test('is answered without the table, and whatever it sends as a secret is not read', async () => {
        const readTable = jest.spyOn(oidcServiceOperations.internal.readByClientId, 'internalCall')
        const site = { clientId: SITE_CLIENT, redirectUri: `${ISSUER}/api/sso/callback` }
        const asSite = { client_id: site.clientId, redirect_uri: site.redirectUri }
        for (const secret of ['', 'x']) {
            for (const authorization of [undefined, 'Basic x', basicHeader('other.example', 'x')]) {
                const form = { ...await newCode(site), ...asSite, client_secret: secret }
                expect(await askForToken({ form, authorization })).toMatchObject(given)
            }
        }
        expect(readTable).not.toHaveBeenCalled()
        await create()
        await newCode()
        expect(readTable).toHaveBeenCalled()
        readTable.mockRestore()
    })
})

describe('signing in to a service made on the site', () => {
    test('gives a public one its tokens once, for the code, the verifier and nothing else', async () => {
        await create()
        const code = await newCode()
        const answer = await askForToken({ form: code })
        expect(answer).toMatchObject({ status: 200, body: { scope: 'openid profile email' } })
        expect(decode(answer.body.id_token)).toMatchObject({
            aud: CLIENT, sub: String(user.id), nonce: 'nonce-1', email: 'test-oidc-services@test.test',
        })
        expect(await askForToken({ form: code })).toMatchObject(invalidGrant)
    })

    test('renders as Omega\'s site, and sends no one who has logged out to the service', async () => {
        await create()
        const client = await oidcClientOf(CLIENT)
        expect(client).toMatchObject({ site: Site.OMEGAWEB, forUsersAlone: true })
        expect(client?.rendersSite(Site.CAREERS)).toBe(false)
        expect(isPostLogoutRedirectUri('https://test-service.example/')).toBe(false)
        expect(isPostLogoutRedirectUri(REDIRECT_URI)).toBe(false)
    })

    test('is for users alone', async () => {
        await create()
        const { id } = await prisma.companyUser.create({
            data: {
                company: { create: { name: 'test-oidc-services', description: '' } },
                email: 'test-oidc-services@example.com',
                firstname: 'Kari',
                lastname: 'Nordmann',
                credentials: { create: { passwordHash: 'x' } },
            },
        })
        const session = Session.fromToken(await companySessionTokenOf(id))
        user = { ...user, session, sid: session.sid ?? 'none' }
        await refused(newCode(), 'UNAUTHORIZED')
    })

    test('demands PKCE of a public service and of one with a secret', async () => {
        for (const withSecret of [false, true]) {
            const { secret } = await create({ withSecret })
            const { session, sid } = user
            for (const pkce of [
                { codeChallenge: null, codeChallengeMethod: null },
                { codeChallenge: hashOf('x'), codeChallengeMethod: 'plain' },
            ]) {
                await refused(oidcOperations.issueCode({
                    params: {
                        clientId: CLIENT, redirectUri: REDIRECT_URI, responseType: 'code', scope: 'openid', state: 's',
                        nonce: null, provider: 'credentials', sid, ...pkce,
                    },
                    session,
                }), 'BAD PARAMETERS')
            }
            const proof: Record<string, string> = secret ? { client_secret: secret } : {}
            const { code } = await newCode()
            expect(await askForToken({ form: { code, ...proof } })).toMatchObject(invalidRequest)
            expect(await askForToken({ form: { code, ...proof, code_verifier: 'v'.repeat(43) } }))
                .toMatchObject(invalidGrant)
            await prisma.oidcService.deleteMany()
        }
    })

    test('takes the secret by the form or by the Basic header, which may name the client alone', async () => {
        const secret = await createWithSecret()
        expect(await askForToken({ form: { ...await newCode(), client_secret: secret } })).toMatchObject(given)
        expect(await askForToken({ form: await newCode(), basic: [CLIENT, secret] })).toMatchObject(given)
        expect(await askForToken({
            form: await newCode(), basic: [CLIENT, secret], leaveOut: ['client_id'],
        })).toMatchObject(given)
        expect(await askForToken({
            form: { ...await newCode(), client_id: '' }, basic: [CLIENT, secret],
        })).toMatchObject(given)
        // The header is form encoded, so what it says is read decoded, and its scheme in any case.
        const encoded = `bASIC ${btoa(`${CLIENT.replace('.', '%2E')}:${secret}`)}`
        expect(await askForToken({ form: await newCode(), authorization: encoded })).toMatchObject(given)
        expect(oidcLib.basicCredentialsOf(`Basic ${btoa('a+b:c%2Bd+e')}`))
            .toEqual({ clientId: 'a b', clientSecret: 'c+d e' })
    })

    test('refuses a service with a secret that does not give the right one, and the code is spent', async () => {
        const secret = await createWithSecret()
        const wrong = randomBytes(32).toString('base64url')
        const attempts: [TokenRequest, Record<string, unknown>][] = [
            [{}, invalidClient],
            [{ form: { client_secret: '' } }, invalidClient],
            [{ form: { client_secret: wrong } }, invalidClient],
            [{ form: { client_secret: hashOf(secret) } }, invalidClient],
            [{ basic: [CLIENT, wrong] }, invalidClientByHeader],
            [{ basic: [CLIENT, ''] }, invalidClientByHeader],
            [{ authorization: `Bearer ${secret}` }, invalidClientByHeader],
            [{ authorization: 'Basic not base64' }, invalidClientByHeader],
            [{ authorization: `Basic ${btoa(secret)}` }, invalidClientByHeader],
            [{ authorization: `Basic ${btoa(`${CLIENT}:%zz`)}` }, invalidClientByHeader],
        ]
        for (const [attempt, answer] of attempts) {
            const code = await newCode()
            expect(await askForToken({ ...attempt, form: { ...code, ...attempt.form } })).toMatchObject(answer)
            // Neither the thief nor anyone else gets anything for it now.
            expect(await askForToken({ form: { ...code, client_secret: secret } })).toMatchObject(invalidGrant)
        }
    })

    test('refuses both ways at once, and a header that names another client than the form', async () => {
        const secret = await createWithSecret()
        expect(await askForToken({
            form: { ...await newCode(), client_secret: secret }, basic: [CLIENT, secret],
        })).toMatchObject(invalidRequest)
        expect(await askForToken({ form: await newCode(), basic: ['other.example', secret] })).toMatchObject(invalidRequest)
    })

    test('refuses a header it cannot read, also beside a right secret and from a public service', async () => {
        const secret = await createWithSecret()
        const authorization = 'Bearer x'
        expect(await askForToken({ form: { ...await newCode(), client_secret: secret }, authorization }))
            .toMatchObject(invalidClientByHeader)
        expect(await askForToken({ form: await newCode(), authorization, leaveOut: ['client_id'] }))
            .toMatchObject(invalidClientByHeader)
        await prisma.oidcService.deleteMany()
        await create()
        expect(await askForToken({ form: await newCode(), authorization })).toMatchObject(invalidClientByHeader)
    })

    test('refuses a public service that sends a secret, by either way, but takes an empty one as none', async () => {
        await create()
        expect(await askForToken({ form: { ...await newCode(), client_secret: 'x' } })).toMatchObject(invalidClient)
        expect(await askForToken({ form: await newCode(), basic: [CLIENT, 'x'] })).toMatchObject(invalidClientByHeader)
        expect(await askForToken({ form: await newCode(), basic: [CLIENT, ''] })).toMatchObject(given)
    })

    test('gives a code to the service it was issued to and to no other', async () => {
        await create()
        const { secret } = await create({ clientId: 'other.example', withSecret: true })
        const asOther = { client_id: 'other.example', client_secret: secret ?? '' }
        expect(await askForToken({ form: { ...await newCode(), ...asOther } })).toMatchObject(invalidGrant)
        const tried = await newCode()
        expect(await askForToken({ form: { ...tried, client_id: 'unknown.example' } })).toMatchObject(invalidClient)
        expect(await askForToken({ form: tried })).toMatchObject(invalidGrant)
        expect(await askForToken({ form: { ...await newCode(), client_id: SITE_CLIENT } })).toMatchObject(invalidGrant)
        expect(await askForToken({
            form: { ...await newCode(), redirect_uri: 'https://test-service.example/other' },
        })).toMatchObject(invalidGrant)
    })

    test('refuses the old secret once a new one is made, and gives a public service none', async () => {
        const old = await createWithSecret()
        const { id } = await stored()
        const code = await newCode()
        const { secret } = await oidcServiceOperations.renewSecret({ params: { id }, session: admin })
        expect(secret).not.toBe(old)
        expect(await askForToken({ form: { ...code, client_secret: old } })).toMatchObject(invalidClient)
        expect(await askForToken({ form: { ...await newCode(), client_secret: secret } })).toMatchObject(given)

        await create({ clientId: 'public.example' })
        const open = await prisma.oidcService.findUniqueOrThrow({ where: { clientId: 'public.example' } })
        await refused(oidcServiceOperations.renewSecret({ params: { id: open.id }, session: admin }), 'BAD PARAMETERS')
        expect(await prisma.oidcService.findUnique({ where: { id: open.id } })).toMatchObject({ secretHash: null })
    })

    test('gives only the scopes the service has, and never one kept from it, also where a row holds it', async () => {
        await refused(oidcServiceOperations.create<'UNSAFE'>({
            data: { ...newService, scopes: ['openid', OIDC_MAIL_SCOPE] }, session: admin,
        }), 'BAD DATA')
        await refused(create({ scopes: ['email'] }), 'BAD DATA')
        await create({ scopes: ['openid', 'email'] })
        const { id } = await stored()
        const all = `openid profile email chat ${OIDC_MAIL_SCOPE} ${OIDC_CHAT_ACCOUNT_SCOPE}`
        expect((await askForToken({ form: await newCode({ scope: all }) })).body.scope).toBe('openid email')

        await prisma.oidcService.update({
            where: { id }, data: { scopes: ['openid', OIDC_MAIL_SCOPE, OIDC_CHAT_ACCOUNT_SCOPE, 'chat'] },
        })
        const { body } = await askForToken({ form: await newCode({ scope: all }) })
        expect(body.scope).toBe('openid')
        expect(decode(body.access_token)).toMatchObject({ scope: 'openid' })
        expect(decode(body.id_token)).not.toHaveProperty('chat_localpart')
        expect(await oidcServiceOperations.readAll({ session: admin })).toMatchObject([{ scopes: ['openid'] }])
    })

    test('refuses a removed service its codes, its tokens at userinfo and new codes', async () => {
        await create()
        const code = await newCode()
        const { body } = await askForToken({ form: await newCode() })
        const userinfo = () => oidcOperations.userinfo({
            params: { accessToken: body.access_token }, session: Session.empty(),
        })
        await expect(userinfo()).resolves.toMatchObject({ sub: String(user.id), name: 'Ola Nordmann' })

        await oidcServiceOperations.destroy({ params: { id: (await stored()).id }, session: admin })
        expect(await askForToken({ form: code })).toMatchObject(invalidClient)
        await refused(userinfo(), 'JWT INVALID')
        await refused(newCode(), 'BAD PARAMETERS')
    })

    test('gives a code nothing of a scope lost since, and refuses it where its callback address is lost', async () => {
        await create()
        const { id } = await stored()
        const change = (data: { redirectUris?: string[], scopes?: ('openid' | 'email')[] }) => oidcServiceOperations.update({
            params: { id }, data: { ...newService, ...data }, session: admin,
        })
        const { body: before } = await askForToken({ form: await newCode() })
        const asked = await newCode()
        await change({ scopes: ['openid', 'email'] })
        const { body } = await askForToken({ form: asked })
        expect(body.scope).toBe('openid email')
        expect(decode(body.id_token)).not.toHaveProperty('name')
        await expect(oidcOperations.userinfo({ params: { accessToken: before.access_token }, session: Session.empty() }))
            .resolves.toEqual({ sub: String(user.id), email: 'test-oidc-services@test.test' })

        const sent = await newCode()
        await change({ redirectUris: ['https://test-service.example/new'] })
        expect(await askForToken({ form: sent })).toMatchObject(invalidGrant)
        await refused(newCode(), 'BAD PARAMETERS')
    })

    test('the authorize endpoint sends errors and visitors on for a callback address of the service alone', async () => {
        await create()
        const ask = (redirectUri: string, query: Record<string, string> = {}) => {
            const url = new URL(`${ISSUER}/api/oidc/authorize`)
            url.search = new URLSearchParams({
                client_id: CLIENT, redirect_uri: redirectUri, response_type: 'code', scope: 'openid', state: 's',
                code_challenge: hashOf('v'), code_challenge_method: 'S256', site: 'CAREERS', ...query,
            }).toString()
            return authorize(new NextRequest(url, { headers: { host: SITE_CLIENT, 'x-forwarded-proto': 'https' } }))
        }
        const toLogin = await ask(REDIRECT_URI)
        expect(new URL(toLogin.headers.get('location') ?? '').pathname).toBe('/login')
        for (const uri of [`${REDIRECT_URI}/`, `${REDIRECT_URI}?x=1`, 'https://TEST-service.example/callback']) {
            const response = await ask(uri)
            expect(response.status).toBe(400)
            expect(response.headers.get('location')).toBeNull()
        }
        expect((await ask(REDIRECT_URI, { client_id: 'unknown\u0000' })).status).toBe(400)
    })
})
