import { oidcOperations } from '@/services/auth/oidc/operations'
import { isPostLogoutRedirectUri, oidcClientOf } from '@/services/auth/oidc/clients'
import { discoveryDocument } from '@/services/auth/oidc/discovery'
import { OIDC_CLAIMS, oidcScopes, userClaims } from '@/services/auth/oidc/scopes'
import { OIDC_CHAT_ACCOUNT_SCOPE, OIDC_MAIL_SCOPE, OIDC_SCOPES } from '@/services/auth/oidc/scopeNames'
import { jwks, signAccessToken, signIdToken, verifyAccessToken } from '@/services/auth/oidc/tokens'
import { GET as userinfo } from '@/app/api/oidc/userinfo/route'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { userOperations } from '@/services/users/operations'
import { aliasOperations } from '@/services/mail/alias/operations'
import { mailingListOperations } from '@/services/mail/list/operations'
import { mailOperations } from '@/services/mail/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { Site } from '@/lib/sites/site'
import { testDomainConfig } from 'tests/testDomains'
import { afterEach, describe, expect, test } from '@jest/globals'
import { decode } from 'jsonwebtoken'
import { NextRequest } from 'next/server'
import { createHash, randomBytes } from 'node:crypto'
import type { Params } from '@/services/serviceOperation'
import type { AnySession } from '@/auth/session/Session'

// The one domain the tests run with, see tests/testDomains.ts: Omega's, which is also the issuer.
const ISSUER = 'https://omega.ntnu.no'
const CLIENT = 'omega.ntnu.no'
const REDIRECT_URI = `${ISSUER}/api/sso/callback`
// The webmail of .env.default, which the tests run with: its host is the client and the mailbox domain.
const WEBMAIL = 'http://mail.omegaweb.localhost:8081'
const WEBMAIL_CLIENT = 'mail.omegaweb.localhost'
// The chat's sign in of .env.default, and where it takes the code back: its callback for the provider.
const CHAT_AUTH = 'http://account.chat.localhost:8091'
const CHAT_CLIENT = 'account.chat.localhost'
const CHAT_REDIRECT_URI = `${CHAT_AUTH}/upstream/callback/000000000000000000000VEVEN`

// The status page of .env.default.
const STATUS_PAGE = 'http://status.localhost:4031'
const STATUS_CLIENT = 'status.localhost'

const hashOf = (value: string) => createHash('sha256').update(value).digest('base64url')

async function createUser(name: string) {
    const created = await prisma.user.create({
        data: {
            username: `test-oidc-${name}`,
            email: `test-oidc-${name}@test.test`,
            firstname: 'Ola',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            // A login by password stands only while there is one.
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    const user = await userOperations.read.internalCall({ params: { id: created.id } })
    const { sid } = await loginSessionOperations.internal.start.internalCall({ data: { userId: user.id } })
    return { user, sid, session: Session.fromJsObject({ user, permissions: [], memberships: [], sid }) }
}

async function createCompanyUserSession() {
    const { id } = await prisma.companyUser.create({
        data: {
            company: { create: { name: 'test-oidc-company', description: '' } },
            email: 'test-oidc@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    return Session.fromToken(await companySessionTokenOf(id))
}

/** A PKCE pair, RFC 7636: the verifier the client keeps and the challenge it sends. */
function pkce() {
    const verifier = randomBytes(32).toString('base64url')
    return { verifier, challenge: hashOf(verifier) }
}

type IssueParams = Params<typeof oidcOperations.issueCode>

type Actor = { session: AnySession, sid?: string }

const issue = (
    { session, sid = session.sid ?? 'none' }: Actor,
    challenge: string,
    overrides: Partial<IssueParams> = {},
) =>
    oidcOperations.issueCode({
        params: {
            clientId: CLIENT,
            redirectUri: REDIRECT_URI,
            responseType: 'code',
            scope: 'openid profile email',
            state: 'state-1',
            nonce: 'nonce-1',
            codeChallenge: challenge,
            codeChallengeMethod: 'S256',
            provider: 'credentials',
            sid,
            ...overrides,
        },
        session,
    })

const exchange = (code: string, verifier: string, overrides: { clientId?: string, redirectUri?: string } = {}) =>
    oidcOperations.exchangeCode({
        params: { clientId: CLIENT, redirectUri: REDIRECT_URI, code, codeVerifier: verifier, ...overrides },
        session: Session.empty(),
    })

/** The answer of the token endpoint to a code of `actor`, once something has happened since it was issued. */
async function tokenAfter(actor: Actor, happens: () => unknown) {
    const { verifier, challenge } = pkce()
    const { code } = await issue(actor, challenge)
    await happens()
    return oidcOperations.token({
        data: {
            grantType: 'authorization_code',
            clientId: CLIENT,
            redirectUri: REDIRECT_URI,
            code,
            codeVerifier: verifier,
        },
        session: Session.empty(),
    })
}

const refused = (call: Promise<unknown>, errorCode: string) => expect(call).rejects.toMatchObject({ errorCode })

/** An alias whose one mailing list the user is on, so the user receives its mail. */
async function createAliasReceivedBy(userId: number, localPart: string) {
    const alias = await aliasOperations.create.internalCall({
        data: { localPart, domain: 'omega.ntnu.no', description: '' },
    })
    const list = await mailingListOperations.create.internalCall({
        data: { name: `${localPart}-list`, description: '' },
    })
    await mailOperations.createAliasMailingListRelation.internalCall({
        data: { mailAliasId: alias.id, mailingListId: list.id },
    })
    await mailOperations.createMailingListUserRelation.internalCall({ data: { userId, mailingListId: list.id } })
    return alias
}

afterEach(async () => {
    await prisma.mailAlias.deleteMany({ where: { address: { startsWith: 'test-oidc-' } } })
    await prisma.mailAddress.deleteMany({ where: { address: { startsWith: 'test-oidc-' } } })
    await prisma.mailingList.deleteMany({ where: { name: { startsWith: 'test-oidc-' } } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-oidc-' } } })
    await prisma.company.deleteMany({ where: { name: { startsWith: 'test-oidc-' } } })
})

const readsNoRoles = { rolesOf: () => [] }

describe('the OpenID Connect provider', () => {
    test('issues a code the client exchanges once, proving it with the verifier', async () => {
        const actor = await createUser('once')
        const { verifier, challenge } = pkce()
        const issued = await issue(actor, challenge)
        // The answer is where the browser goes: back to the client with the code and its state.
        expect(issued).toMatchObject({ state: 'state-1', redirectUri: REDIRECT_URI })
        const { code } = issued
        expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/)
        // Stored hashed, so the table never holds a usable code.
        expect(await prisma.oidcAuthorizationCode.findUnique({ where: { codeHash: hashOf(code) } })).toMatchObject({
            sid: actor.sid,
            clientId: CLIENT,
            scope: 'openid profile email',
            nonce: 'nonce-1',
            provider: 'credentials',
        })

        await expect(exchange(code, verifier)).resolves.toEqual({
            provider: 'credentials',
            sid: actor.sid,
            clientId: CLIENT,
            scopes: ['openid', 'profile', 'email'],
            nonce: 'nonce-1',
        })
        await refused(exchange(code, verifier), 'DISSALLOWED')
    })

    test('ignores scopes it does not know, and refuses a request without openid', async () => {
        const actor = await createUser('scopes')
        const { verifier, challenge } = pkce()
        const { code } = await issue(actor, challenge, { scope: 'openid offline_access email', nonce: null })
        await expect(exchange(code, verifier)).resolves.toMatchObject({ scopes: ['openid', 'email'], nonce: null })
        await refused(issue(actor, challenge, { scope: 'profile email' }), 'BAD PARAMETERS')
    })

    test('gives the mail scope to the webmail alone', async () => {
        const actor = await createUser('mail-scope')
        const forSite = pkce()
        const { code: siteCode } = await issue(actor, forSite.challenge, { scope: `openid ${OIDC_MAIL_SCOPE}` })
        await expect(exchange(siteCode, forSite.verifier)).resolves.toMatchObject({ scopes: ['openid'] })

        const forWebmail = pkce()
        const webmail = { clientId: WEBMAIL_CLIENT, redirectUri: `${WEBMAIL}/en/auth/callback` }
        const { code } = await issue(actor, forWebmail.challenge, { ...webmail, scope: `openid ${OIDC_MAIL_SCOPE}` })
        await expect(exchange(code, forWebmail.verifier, webmail)).resolves.toMatchObject({
            clientId: WEBMAIL_CLIENT,
            scopes: ['openid', OIDC_MAIL_SCOPE],
        })
    })

    test('gives a user their chat account when they sign in to the chat, and says who they are there', async () => {
        const actor = await createUser('chat-scope')
        const forSite = pkce()
        const { code: siteCode } = await issue(actor, forSite.challenge, { scope: `openid ${OIDC_CHAT_ACCOUNT_SCOPE}` })
        await expect(exchange(siteCode, forSite.verifier)).resolves.toMatchObject({ scopes: ['openid'] })
        // Signing in to a site is not signing in to the chat.
        expect(await prisma.chatUser.count({ where: { userId: actor.user.id } })).toBe(0)

        const chat = { clientId: CHAT_CLIENT, redirectUri: CHAT_REDIRECT_URI }
        const first = pkce()
        const { code } = await issue(actor, first.challenge, {
            ...chat, scope: `openid profile email ${OIDC_CHAT_ACCOUNT_SCOPE}`,
        })
        expect(await prisma.chatUser.findUnique({ where: { userId: actor.user.id } }))
            .toMatchObject({ localpart: 'test-oidc-chat-scope' })

        const tokens = await oidcOperations.token({
            data: { grantType: 'authorization_code', ...chat, code, codeVerifier: first.verifier },
            session: Session.empty(),
        })
        expect(tokens.scope).toBe(`openid profile email ${OIDC_CHAT_ACCOUNT_SCOPE}`)
        expect(decode(tokens.id_token)).toMatchObject({
            sub: String(actor.user.id),
            aud: CHAT_CLIENT,
            chat_localpart: 'test-oidc-chat-scope',
            name: 'Ola Nordmann',
            email: actor.user.email,
        })

        // The account is the same at the next sign in, whatever their username is by then.
        await prisma.user.update({ where: { id: actor.user.id }, data: { username: 'test-oidc-chat-renamed' } })
        await issue(actor, pkce().challenge, { ...chat, scope: `openid ${OIDC_CHAT_ACCOUNT_SCOPE}` })
        expect(await prisma.chatUser.findMany({ where: { userId: actor.user.id } }))
            .toMatchObject([{ localpart: 'test-oidc-chat-scope' }])
        await expect(userClaims(actor.user.id, ['openid', OIDC_CHAT_ACCOUNT_SCOPE], readsNoRoles))
            .resolves.toEqual({ chat_localpart: 'test-oidc-chat-scope' })
    })

    test.each([
        OIDC_CHAT_ACCOUNT_SCOPE, 'chat', `${OIDC_CHAT_ACCOUNT_SCOPE} chat`,
    ])('the scope of the chat account is given as %s, to the chat\'s sign in alone', async name => {
        const username = `asks-${name.replace(' ', '-')}`
        const actor = await createUser(username)
        const signIn = async (client: { clientId: string, redirectUri: string }) => {
            const { verifier, challenge } = pkce()
            const { code } = await issue(actor, challenge, { ...client, scope: `openid profile ${name}` })
            const tokens = await oidcOperations.token({
                data: { grantType: 'authorization_code', ...client, code, codeVerifier: verifier },
                session: Session.empty(),
            })
            const userInfo = await oidcOperations.userinfo({
                params: { accessToken: tokens.access_token }, session: Session.empty(),
            })
            return { scope: tokens.scope, said: [decode(tokens.id_token), decode(tokens.access_token), userInfo] }
        }

        const chat = await signIn({ clientId: CHAT_CLIENT, redirectUri: CHAT_REDIRECT_URI })
        // By the name it was asked for.
        expect(chat.scope).toBe(`openid profile ${name}`)
        expect(chat.said[1]).toMatchObject({ scope: `openid profile ${name}` })
        chat.said.forEach(said => expect(said).toMatchObject({
            chat_localpart: `test-oidc-${username}`, name: 'Ola Nordmann',
        }))

        for (const client of [
            { clientId: CLIENT, redirectUri: REDIRECT_URI },
            { clientId: WEBMAIL_CLIENT, redirectUri: `${WEBMAIL}/en/auth/callback` },
        ]) {
            const other = await signIn(client)
            expect(other.scope).toBe('openid profile')
            other.said.forEach(said => expect(said).not.toHaveProperty('chat_localpart'))
        }
    })

    test('gives no chat account for a request it refuses', async () => {
        const actor = await createUser('chat-refused')
        const { challenge } = pkce()
        const elsewhere = { clientId: CHAT_CLIENT, redirectUri: `${CHAT_AUTH}/elsewhere` }
        await refused(issue(actor, challenge, elsewhere), 'BAD PARAMETERS')
        const chat = { clientId: CHAT_CLIENT, redirectUri: CHAT_REDIRECT_URI }
        await refused(issue({ session: Session.empty() }, challenge, chat), 'UNAUTHENTICATED')
        expect(await prisma.chatUser.count({ where: { userId: actor.user.id } })).toBe(0)
    })

    test('refuses a code to an unknown client, to an unregistered redirect uri, and to a plain challenge', async () => {
        const actor = await createUser('clients')
        const { challenge } = pkce()
        await refused(issue(actor, challenge, { clientId: 'evil.example' }), 'BAD PARAMETERS')
        await refused(issue(actor, challenge, { redirectUri: `${ISSUER}/elsewhere` }), 'BAD PARAMETERS')
        await refused(issue(actor, challenge, { codeChallengeMethod: 'plain' }), 'BAD PARAMETERS')
        await refused(issue(actor, challenge, { codeChallenge: 'short' }), 'BAD PARAMETERS')
        await refused(issue(actor, challenge, { responseType: 'token' }), 'BAD PARAMETERS')
        await refused(issue(actor, challenge, { state: '' }), 'BAD PARAMETERS')
        // A parameter that was not on the wire at all is refused by its wire name, which the routes pass on.
        await expect(issue(actor, challenge, { redirectUri: null })).rejects.toMatchObject({
            parseError: { error: { issues: [
                expect.objectContaining({ path: ['redirectUri'], message: 'redirect_uri is required' }),
            ] } },
        })
    })

    test('the token endpoint trades the code for the tokens, and takes the one grant type', async () => {
        const actor = await createUser('token-endpoint')
        const { verifier, challenge } = pkce()
        const { code } = await issue(actor, challenge, { scope: 'openid email' })
        const grant = { clientId: CLIENT, redirectUri: REDIRECT_URI, code, codeVerifier: verifier }
        await refused(oidcOperations.token({
            data: { ...grant, grantType: 'client_credentials' },
            session: Session.empty(),
        }), 'BAD DATA')
        const tokens = await oidcOperations.token({
            data: { ...grant, grantType: 'authorization_code' },
            session: Session.empty(),
        })
        expect(tokens).toMatchObject({ token_type: 'Bearer', expires_in: 3600, scope: 'openid email' })
        expect(decode(tokens.id_token)).toMatchObject({ aud: CLIENT, sub: String(actor.user.id), nonce: 'nonce-1' })
        expect(verifyAccessToken(tokens.access_token)).toMatchObject({ userId: actor.user.id, scopes: ['openid', 'email'] })

        // The userinfo endpoint answers that token with the claims, and nothing else.
        await expect(oidcOperations.userinfo({ params: { accessToken: tokens.access_token }, session: Session.empty() }))
            .resolves.toEqual({ sub: String(actor.user.id), email: actor.user.email })
        await refused(oidcOperations.userinfo({
            params: { accessToken: `${tokens.access_token}x` },
            session: Session.empty(),
        }), 'JWT INVALID')
    })

    test('a logged out visitor is sent to the uri asked for when it is ours, and to the frontpage otherwise', async () => {
        const endSession = (postLogoutRedirectUri: string | null) =>
            oidcOperations.endSession({ params: { postLogoutRedirectUri, sid: null }, session: Session.empty() })
        await expect(endSession(`${ISSUER}/career`)).resolves.toEqual({ redirectTo: `${ISSUER}/career` })
        await expect(endSession('https://evil.example/')).resolves.toEqual({ redirectTo: `${ISSUER}/` })
        await expect(endSession(null)).resolves.toEqual({ redirectTo: `${ISSUER}/` })
    })

    test('issues a code for the login session it is asked from, and for no other of the user or of anyone', async () => {
        await refused(issue({ session: Session.empty() }, pkce().challenge), 'UNAUTHENTICATED')
        const actor = await createUser('login-session')
        const second = await loginSessionOperations.internal.start.internalCall({ data: { userId: actor.user.id } })
        await refused(issue({ ...actor, sid: second.sid }, pkce().challenge), 'UNAUTHORIZED')
        const { sid } = await createUser('other')
        await refused(issue({ ...actor, sid }, pkce().challenge), 'UNAUTHORIZED')
    })

    test('makes no token of a company user, whose id may be a user\'s too, and spends the code', async () => {
        const session = await createCompanyUserSession()
        const { verifier, challenge } = pkce()
        const { code } = await issue({ session }, challenge, { provider: 'company-credentials' })
        await refused(oidcOperations.token({
            data: {
                grantType: 'authorization_code',
                clientId: CLIENT,
                redirectUri: REDIRECT_URI,
                code,
                codeVerifier: verifier,
            },
            session: Session.empty(),
        }), 'DISSALLOWED')
        await refused(exchange(code, verifier), 'DISSALLOWED')
    })

    test('makes no token of a login session that has ended since the code was issued', async () => {
        const actor = await createUser('ended')
        await expect(tokenAfter(actor, () => undefined)).resolves.toMatchObject({ token_type: 'Bearer' })
        await refused(tokenAfter(actor, () => (
            loginSessionOperations.end.internalCall({ params: { sid: actor.sid } })
        )), 'DISSALLOWED')
    })

    test('refuses an exchange by another client, to another uri, with a wrong verifier, or of an expired code', async () => {
        const actor = await createUser('exchange')
        const fresh = async () => {
            const pair = pkce()
            return { ...pair, code: (await issue(actor, pair.challenge)).code }
        }

        const byOther = await fresh()
        await refused(exchange(byOther.code, byOther.verifier, { clientId: 'evil.example' }), 'DISSALLOWED')
        const toOther = await fresh()
        await refused(exchange(toOther.code, toOther.verifier, { redirectUri: `${ISSUER}/elsewhere` }), 'DISSALLOWED')
        const wrongVerifier = await fresh()
        await refused(exchange(wrongVerifier.code, pkce().verifier), 'DISSALLOWED')
        await refused(exchange('no-such-code', pkce().verifier), 'DISSALLOWED')
        // A refused exchange spends the code too.
        await refused(exchange(wrongVerifier.code, wrongVerifier.verifier), 'DISSALLOWED')

        const expired = await fresh()
        await prisma.oidcAuthorizationCode.updateMany({
            where: { sid: actor.sid },
            data: { expiresAt: new Date(Date.now() - 1000) },
        })
        await refused(exchange(expired.code, expired.verifier), 'DISSALLOWED')
    })

    test('sweeps expired codes out as it issues a new one', async () => {
        const actor = await createUser('sweep')
        await issue(actor, pkce().challenge)
        await prisma.oidcAuthorizationCode.updateMany({
            where: { sid: actor.sid },
            data: { expiresAt: new Date(Date.now() - 1000) },
        })
        await issue(actor, pkce().challenge)
        expect(await prisma.oidcAuthorizationCode.count({ where: { sid: actor.sid } })).toBe(1)
    })

    test('the clients are the sites\' domains, taking the code back at their SSO callback', async () => {
        const client = await oidcClientOf(CLIENT)
        expect(client).toMatchObject({
            id: CLIENT, site: Site.OMEGAWEB, scopes: ['openid', 'profile', 'email'], forUsersAlone: false,
        })
        expect(client?.acceptsRedirectUri(REDIRECT_URI)).toBe(true)
        expect(client?.acceptsRedirectUri(`${ISSUER}/elsewhere`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${REDIRECT_URI}/more`)).toBe(false)
        // A domain of Omega's serves every site, so the login may render as any of them.
        expect(client?.rendersSite(Site.CAREERS)).toBe(true)
        expect(await oidcClientOf('contactor.no')).toBeNull()
        expect(isPostLogoutRedirectUri(`${ISSUER}/`)).toBe(true)
        expect(isPostLogoutRedirectUri(`${ISSUER}/career`)).toBe(true)
        expect(isPostLogoutRedirectUri('https://evil.example/')).toBe(false)
        expect(isPostLogoutRedirectUri(ISSUER.replace('https://', 'http://'))).toBe(false)
        expect(isPostLogoutRedirectUri('not a url')).toBe(false)
    })

    test('a site on a domain of its own is a client there, and its login renders as that site alone', async () => {
        DomainContext.configure(DomainConfig.parse({
            'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
            'contactor.no': { site: 'CAREERS', main: true },
            'login.omega.ntnu.no': { auth: true },
        }))
        try {
            const client = await oidcClientOf('contactor.no')
            expect(client).toMatchObject({ id: 'contactor.no', site: Site.CAREERS, scopes: ['openid', 'profile', 'email'] })
            expect(client?.acceptsRedirectUri('https://contactor.no/api/sso/callback')).toBe(true)
            expect(client?.acceptsRedirectUri(REDIRECT_URI)).toBe(false)
            expect(client?.rendersSite(Site.CAREERS)).toBe(true)
            expect(client?.rendersSite(Site.OMEGAWEB)).toBe(false)
            expect(isPostLogoutRedirectUri('https://contactor.no/')).toBe(true)
            expect(isPostLogoutRedirectUri('https://login.omega.ntnu.no/')).toBe(true)
        } finally {
            DomainContext.configure(testDomainConfig)
        }
    })

    test('the webmail is a client too, taking the code back under any locale, and alone given the mail scope', async () => {
        const client = await oidcClientOf(WEBMAIL_CLIENT)
        expect(client).toMatchObject({
            id: WEBMAIL_CLIENT,
            site: Site.OMEGAWEB,
            scopes: ['openid', 'profile', 'email', OIDC_MAIL_SCOPE],
            forUsersAlone: true,
        })
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/en/auth/callback`)).toBe(true)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/nb-NO/auth/callback`)).toBe(true)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/auth/callback`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/en/auth/callback?next=x`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/en/auth/callback#x`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/en/auth/callback/more`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${WEBMAIL}/more/en/auth/callback`)).toBe(false)
        expect(client?.acceptsRedirectUri(`https://${WEBMAIL_CLIENT}:8081/en/auth/callback`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${ISSUER}/en/auth/callback`)).toBe(false)
        // The webmail has no site of its own, so the login renders as Omega's.
        expect(client?.rendersSite(Site.CAREERS)).toBe(false)
        expect(isPostLogoutRedirectUri(`${WEBMAIL}/`)).toBe(true)
    })

    test('the chat\'s sign in is a client, taking the code back at its callback, alone given the chat scope', async () => {
        const client = await oidcClientOf(CHAT_CLIENT)
        expect(client).toMatchObject({
            id: CHAT_CLIENT,
            site: Site.OMEGAWEB,
            scopes: ['openid', 'profile', 'email', OIDC_CHAT_ACCOUNT_SCOPE],
            forUsersAlone: true,
        })
        expect(client?.acceptsRedirectUri(CHAT_REDIRECT_URI)).toBe(true)
        expect(client?.acceptsRedirectUri(`${CHAT_AUTH}/upstream/callback/not-a-ulid`)).toBe(false)
        expect(client?.acceptsRedirectUri(`${CHAT_REDIRECT_URI}/more`)).toBe(false)
        expect(client?.acceptsRedirectUri(CHAT_REDIRECT_URI.replace('/upstream', '/more/upstream'))).toBe(false)
        expect(client?.acceptsRedirectUri(`${CHAT_REDIRECT_URI}?next=x`)).toBe(false)
        expect(client?.acceptsRedirectUri(CHAT_REDIRECT_URI.replace('http://', 'https://'))).toBe(false)
        expect(client?.acceptsRedirectUri(CHAT_REDIRECT_URI.replace(CHAT_AUTH, ISSUER))).toBe(false)
        // The chat has no site of its own, so the login renders as Omega's.
        expect(client?.rendersSite(Site.CAREERS)).toBe(false)
        // It does not ask to have its users back once they have logged out.
        expect(isPostLogoutRedirectUri(`${CHAT_AUTH}/`)).toBe(false)
        // Only the chat's sign in gives a chat account.
        expect((await oidcClientOf(CLIENT))?.beforeCode).toBeUndefined()
        expect((await oidcClientOf(WEBMAIL_CLIENT))?.beforeCode).toBeUndefined()
    })

    test('the status page is a client too, for users alone, taking the code back at its one callback', async () => {
        const client = await oidcClientOf(STATUS_CLIENT)
        expect(client).toMatchObject({ id: STATUS_CLIENT, scopes: ['openid', 'roles'], forUsersAlone: true })
        const callback = `${STATUS_PAGE}/api/sign-in/callback`
        expect(client?.acceptsRedirectUri(callback)).toBe(true)
        for (const uri of [`${callback}?next=x`, `${callback}/`, `${STATUS_PAGE}/`, `${ISSUER}/api/sign-in/callback`]) {
            expect(client?.acceptsRedirectUri(uri)).toBe(false)
        }
    })

    test('signs tokens the published key verifies, naming the key by the id the JWKS gives it', async () => {
        const { user } = await createUser('tokens')
        const { keys } = jwks()
        expect(keys).toHaveLength(1)
        expect(keys[0]).toMatchObject({ kty: 'EC', crv: 'P-256', alg: 'ES256', use: 'sig' })
        expect(keys[0].kid).toMatch(/^[A-Za-z0-9_-]{43}$/)

        const accessToken = signAccessToken({
            clientId: CLIENT, userId: user.id, scopes: ['openid', 'email'], claims: { email: user.email, groups: ['a@b'] },
        })
        expect(decode(accessToken, { complete: true })?.header)
            .toMatchObject({ alg: 'ES256', typ: 'at+jwt', kid: keys[0].kid })
        // The client is among the audiences, which is what the mail server is told to accept a token by.
        expect(decode(accessToken)).toMatchObject({
            iss: ISSUER, aud: [ISSUER, CLIENT], sub: String(user.id), email: user.email, groups: ['a@b'],
        })
        expect(verifyAccessToken(accessToken)).toEqual({ userId: user.id, clientId: CLIENT, scopes: ['openid', 'email'] })
        expect(() => verifyAccessToken(`${accessToken}x`)).toThrow()

        // A key the server lacks or cannot read is not the bearer's fault, so it is no JWT INVALID.
        const errorCodeOf = (run: () => unknown) => {
            try {
                run()
                return null
            } catch (error) {
                return (error as { errorCode?: string }).errorCode ?? 'not a service error'
            }
        }
        expect(errorCodeOf(() => verifyAccessToken(`${accessToken}x`))).toBe('JWT INVALID')
        const publicKey = process.env.JWT_PUBLIC_KEY
        try {
            Reflect.deleteProperty(process.env, 'JWT_PUBLIC_KEY')
            expect(errorCodeOf(() => verifyAccessToken(accessToken))).toBe('INVALID CONFIGURATION')
            process.env.JWT_PUBLIC_KEY = 'not a key'
            expect(errorCodeOf(() => verifyAccessToken(accessToken))).toBe('INVALID CONFIGURATION')
        } finally {
            process.env.JWT_PUBLIC_KEY = publicKey
        }

        const claims = await userClaims(user.id, ['openid', 'profile', 'email'], readsNoRoles)
        const idToken = signIdToken({ clientId: CLIENT, userId: user.id, nonce: 'nonce-1', claims })
        expect(decode(idToken, { complete: true })?.header).toMatchObject({ alg: 'ES256', kid: keys[0].kid })
        expect(decode(idToken)).toMatchObject({
            iss: ISSUER,
            aud: CLIENT,
            sub: String(user.id),
            nonce: 'nonce-1',
            preferred_username: user.username,
            name: 'Ola Nordmann',
            given_name: 'Ola',
            family_name: 'Nordmann',
            email: user.email,
        })
    })

    test('gives the claims the scopes ask for and no others', async () => {
        const { user } = await createUser('claims')
        expect(await userClaims(user.id, ['openid'], readsNoRoles)).toEqual({})
        expect(await userClaims(user.id, ['openid', 'email'], readsNoRoles)).toEqual({ email: user.email })
        expect(Object.keys(await userClaims(user.id, ['openid', 'profile'], readsNoRoles))).toEqual([
            'preferred_username', 'name', 'given_name', 'family_name',
        ])
    })

    test('the mail scope gives no claim: which mailboxes a user may open is not in the token', async () => {
        const { user } = await createUser('groups')
        await createAliasReceivedBy(user.id, 'test-oidc-styret')

        expect(await userClaims(user.id, ['openid', OIDC_MAIL_SCOPE], readsNoRoles)).toEqual({})
    })

    test('userinfo blames a bad token on the bearer and a failure of its own on the server', async () => {
        const ask = (token: string) => userinfo(new NextRequest(`${ISSUER}/api/oidc/userinfo`, {
            headers: { host: new URL(ISSUER).host, 'x-forwarded-proto': 'https', authorization: `Bearer ${token}` },
        }))
        const badToken = await ask('not-a-token')
        expect(badToken.status).toBe(401)
        expect(badToken.headers.get('www-authenticate')).toMatch(/^Bearer error="invalid_token"/)

        const publicKey = process.env.JWT_PUBLIC_KEY
        try {
            Reflect.deleteProperty(process.env, 'JWT_PUBLIC_KEY')
            const broken = await ask('not-a-token')
            expect(broken.status).toBe(500)
            expect(broken.headers.get('www-authenticate')).toBeNull()
            expect(await broken.text()).toBe('')
        } finally {
            process.env.JWT_PUBLIC_KEY = publicKey
        }
    })

    test('the discovery document names the endpoints on the issuer', () => {
        expect(discoveryDocument()).toMatchObject({
            issuer: ISSUER,
            authorization_endpoint: `${ISSUER}/api/oidc/authorize`,
            token_endpoint: `${ISSUER}/api/oidc/token`,
            userinfo_endpoint: `${ISSUER}/api/oidc/userinfo`,
            jwks_uri: `${ISSUER}/api/oidc/jwks`,
            end_session_endpoint: `${ISSUER}/api/oidc/end-session`,
            response_types_supported: ['code'],
            code_challenge_methods_supported: ['S256'],
            token_endpoint_auth_methods_supported: ['none', 'client_secret_basic', 'client_secret_post'],
            id_token_signing_alg_values_supported: ['ES256'],
        })
        // Its scopes are the list's and its claims the table's: the mail scope so the webmail asks for it, and groups.
        expect(discoveryDocument().scopes_supported).toEqual(OIDC_SCOPES)
        expect(discoveryDocument().claims_supported).toEqual(OIDC_CLAIMS)
        // The former name of the chat account's scope is taken and not listed.
        expect(OIDC_SCOPES).toEqual(['openid', 'profile', 'email', OIDC_MAIL_SCOPE, 'chat_account', 'roles'])
        expect(OIDC_CLAIMS).toEqual(['sub', ...Object.values(oidcScopes).flatMap(scope => Object.keys(scope.claims))])
        expect(OIDC_CLAIMS).not.toContain('groups')
    })
})
