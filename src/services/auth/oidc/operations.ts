import '@ow-server-only'
import { oidcContract } from './contract'
import { isPostLogoutRedirectUri, oidcClientOf } from './clients'
import { OIDC_CODE_LIFETIME_MS, OIDC_TOKEN_LIFETIME_S, oidcIssuer } from './constants'
import { oidcScopeOf } from './scopeNames'
import { userClaims } from './scopes'
import { discoveryDocument } from './discovery'
import { jwks, signAccessToken, signIdToken, verifyAccessToken } from './tokens'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { loginProviderSchema } from '@/services/auth/loginSessions/schemas'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError, Smorekopp } from '@/services/error'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { createHash, randomBytes } from 'node:crypto'
import type { OidcClient } from './implementSpecialService'
import type { Prisma } from '@/prisma-generated-pn-client'
import type { z } from 'zod'

/** Codes and verifiers are stored and compared hashed, as base64url, which is how a PKCE challenge is written. */
const hashOf = (value: string) => createHash('sha256').update(value).digest('base64url')

type ExchangeParams = z.output<typeof oidcContract.exchangeCode.params>

/**
 * The code as it was issued, or null for an unknown one. It is deleted as it is read, in the one
 * statement, so it is good once however many exchange it at the same time.
 */
function spendCode(prisma: Prisma.TransactionClient, code: string) {
    return prisma.oidcAuthorizationCode.delete({
        where: { codeHash: hashOf(code) },
    }).catch((error: unknown) => {
        if (error instanceof PrismaClientKnownRequestError && error.code === 'P2025') return null
        throw error
    })
}

/**
 * The login session a spent code hands on, for the client that got it. A code that is unknown, used,
 * expired, another client's, sent to another uri or not proved by its verifier is refused alike, so a
 * refusal tells nothing about which.
 */
function grantOf(stored: Awaited<ReturnType<typeof spendCode>>, params: ExchangeParams) {
    const valid = stored !== null
        && stored.expiresAt.getTime() > Date.now()
        && stored.clientId === params.clientId
        && stored.redirectUri === params.redirectUri
        && stored.codeChallenge === hashOf(params.codeVerifier)
    if (!valid) {
        throw new ServiceError('DISSALLOWED', 'Koden er ukjent, brukt, utløpt eller ikke klientens')
    }
    return {
        provider: loginProviderSchema.parse(stored.provider),
        sid: stored.sid,
        clientId: stored.clientId,
        scopes: stored.scope.split(' '),
        nonce: stored.nonce,
    }
}

export const oidcOperations = {
    /**
     * The authorization request, RFC 6749 section 4.1.1: a code for the login session it is asked
     * from, which a site exchanges for a session of its own, and any other client for tokens at the
     * token endpoint. The client and its redirect uri are checked here, before anything is sent to
     * that uri, and the scopes are cut to those the client may have. What the client's sign in sets
     * up for the user is set up first, see `beforeCode` in implementSpecialService.ts. The code is
     * stored hashed, with what the exchange must match, and lives OIDC_CODE_LIFETIME_MS. The answer
     * is where to send the browser: back to the client with the code and its state.
     */
    issueCode: defineOperation(oidcContract.issueCode, {
        read: false,
        authorizerData: async ({ params }) => ({
            sid: params.sid,
            forUsersAlone: (await oidcClientOf(params.clientId))?.forUsersAlone ?? false,
        }),
        operation: async ({ params, prisma, caller }) => {
            const client = await oidcClientOf(params.clientId)
            if (!client) throw new ServiceError('BAD PARAMETERS', 'Ukjent klient')
            if (!client.acceptsRedirectUri(params.redirectUri)) {
                throw new ServiceError('BAD PARAMETERS', 'Klienten har ingen slik redirect_uri')
            }
            const scopes = scopesGivenTo(client, params.scope)
            const { userId } = await loginSessionOperations.internal.readOwner.internalCall({
                params: { sid: params.sid },
                prisma,
            })
            if (userId !== null) await client.beforeCode?.(userId, caller)
            // Expired codes are no use to anyone, so each new one sweeps them out.
            await prisma.oidcAuthorizationCode.deleteMany({ where: { expiresAt: { lt: new Date() } } })
            const code = randomBytes(32).toString('base64url')
            await prisma.oidcAuthorizationCode.create({
                data: {
                    codeHash: hashOf(code),
                    provider: params.provider,
                    sid: params.sid,
                    clientId: client.id,
                    redirectUri: params.redirectUri,
                    scope: scopes.join(' '),
                    nonce: params.nonce,
                    codeChallenge: params.codeChallenge,
                    expiresAt: new Date(Date.now() + OIDC_CODE_LIFETIME_MS),
                },
            })
            return { code, state: params.state, redirectUri: params.redirectUri }
        },
    }),

    /**
     * The login session a code hands on, see {@link grantOf}, for a client of this app's own,
     * which starts a session of it rather than taking tokens.
     */
    exchangeCode: defineOperation(oidcContract.exchangeCode, {
        read: false,
        operation: async ({ params, prisma }) => grantOf(await spendCode(prisma, params.code), params),
    }),

    /**
     * The token request, RFC 6749 section 4.1.3: the client trades the code it was sent, proving it
     * with its PKCE verifier, for the token response of section 5.1: an ID token saying who signed
     * in and an access token for userinfo, which the webmail also hands the mail server. The tokens
     * name a user by their id, so none is made for a company user, and none once the login session has ended.
     *
     * The code is spent once the fields of the form are read, before the client is checked, so whoever
     * tries a code without what proves the client has made it useless. The client is looked up as it is
     * now, so one that is removed, or has lost the uri the code was sent to, gets no token for a code it
     * already had, and a scope it has lost is left out.
     */
    token: defineOperation(oidcContract.token, {
        read: false,
        operation: async ({ data, prisma }) => {
            const spent = await spendCode(prisma, data.code)
            const client = await oidcClientOf(data.clientId)
            if (!client) throw new Smorekopp('UNAUTHENTICATED', 'Ukjent klient')
            client.authenticate(data)
            const grant = grantOf(spent, data)
            if (!client.acceptsRedirectUri(data.redirectUri)) {
                throw new ServiceError('DISSALLOWED', 'Klienten har ikke lenger denne redirect_uri')
            }
            const scopes = scopesGivenTo(client, grant.scopes)
            const loginSession = await loginSessionOperations.internal.check.internalCall({
                params: { sid: grant.sid, provider: grant.provider },
                prisma,
            })
            if (!loginSession) throw new ServiceError('DISSALLOWED', 'Innloggingen er avsluttet')
            const { userId } = await loginSessionOperations.internal.readOwner.internalCall({
                params: { sid: grant.sid },
                prisma,
            })
            if (userId === null) throw new ServiceError('DISSALLOWED', 'Koden er ikke for en bruker')
            const claims = await userClaims(userId, scopes, client)
            const identity = { clientId: grant.clientId, userId }
            return {
                access_token: signAccessToken({ ...identity, scopes, claims }),
                token_type: 'Bearer',
                expires_in: OIDC_TOKEN_LIFETIME_S,
                scope: scopes.join(' '),
                id_token: signIdToken({ ...identity, nonce: grant.nonce, claims }),
            }
        },
    }),

    /**
     * The userinfo response, OpenID Connect Core section 5.3: the claims of the user an access token is
     * for, as far as its client still has the scopes, and none for a client that is removed.
     */
    userinfo: defineOperation(oidcContract.userinfo, {
        read: true,
        operation: async ({ params }) => {
            const token = verifyAccessToken(params.accessToken)
            const client = await oidcClientOf(token.clientId)
            if (!client) throw new ServiceError('JWT INVALID', 'The client of the token is gone')
            const claims = await userClaims(token.userId, scopesGivenTo(client, token.scopes), client)
            return { sub: String(token.userId), ...claims }
        },
    }),

    /**
     * Ends the login session of the one who logs out, and says where they go, RP-Initiated Logout
     * section 2: the uri the client asked for when it is one of ours, the provider's own frontpage
     * otherwise.
     */
    endSession: defineOperation(oidcContract.endSession, {
        read: false,
        operation: async ({ params, caller }) => {
            if (params.sid !== null) await loginSessionOperations.end({ params: { sid: params.sid }, caller })
            return {
                redirectTo: params.postLogoutRedirectUri && isPostLogoutRedirectUri(params.postLogoutRedirectUri)
                    ? params.postLogoutRedirectUri
                    : `${oidcIssuer()}/`,
            }
        },
    }),

    /** The discovery document, see discovery.ts. */
    discovery: defineOperation(oidcContract.discovery, {
        read: true,
        operation: () => discoveryDocument(),
    }),

    /** The key set the tokens are verified with, see tokens.ts. */
    jwks: defineOperation(oidcContract.jwks, {
        read: true,
        operation: () => jwks(),
    }),
} as const

/** Those of the scopes `names` that the client may have, under the names they were asked for by. */
function scopesGivenTo(client: OidcClient, names: readonly string[]): string[] {
    return names.filter(name => {
        const scope = oidcScopeOf(name)
        return scope !== null && client.scopes.includes(scope)
    })
}
