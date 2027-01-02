import { oidcProtocol } from './constants'
import { oidcScopeOf } from './scopeNames'
import { oidcWireNames } from './wire'
import { loginSessionParamsFieldSchemas } from '@/services/auth/loginSessions/schemas'
import { z } from 'zod'

/**
 * A parameter as it comes off the wire, see wire.ts: null when it is not there, which is refused
 * by the parameter's wire name, as is an empty one.
 */
const parameter = (wireName: string) => z.string().nullable().transform((value, context) => {
    if (value === null || value === '') {
        context.addIssue({ code: z.ZodIssueCode.custom, message: `${wireName} is required` })
        return z.NEVER
    }
    return value
})

/** A parameter the protocol allows one value of, see oidcProtocol. */
const oneOf = (wireName: string, allowed: string, message: string) =>
    parameter(wireName).refine(value => value === allowed, message)

/** The parameters of the protocol, as the client sends them, see RFC 6749 and OpenID Connect Core. */
export const oidcParamsFieldSchemas = z.object({
    clientId: parameter(oidcWireNames.clientId),
    redirectUri: parameter(oidcWireNames.redirectUri).pipe(z.string().url('Invalid url')),
    responseType: oneOf(
        oidcWireNames.responseType,
        oidcProtocol.responseType,
        'Only the authorization code flow is supported',
    ),
    /** The scopes asked for, space separated. Unknown ones are ignored, as section 3.1.2.1 says; `openid` must be there. */
    scope: parameter(oidcWireNames.scope)
        .transform(scope => scope.split(' ').filter(name => oidcScopeOf(name) !== null))
        .refine(scopes => scopes.includes('openid'), 'An OpenID Connect request asks for the openid scope'),
    /** The client's own value, which it gets back with the code and ties the answer to its request by. */
    state: parameter(oidcWireNames.state),
    nonce: z.string().min(1).nullable(),
    /** The S256 challenge, RFC 7636: the base64url sha256 of the verifier, which is 43 characters. */
    codeChallenge: parameter(oidcWireNames.codeChallenge)
        .pipe(z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'The code challenge is the base64url sha256 of the verifier')),
    codeChallengeMethod: oneOf(
        oidcWireNames.codeChallengeMethod,
        oidcProtocol.codeChallengeMethod,
        `${oidcWireNames.codeChallengeMethod} must be ${oidcProtocol.codeChallengeMethod}`,
    ),
    codeVerifier: parameter(oidcWireNames.codeVerifier)
        .pipe(z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/, 'A code verifier is 43 to 128 unreserved characters')),
    code: parameter(oidcWireNames.code),
    grantType: oneOf(oidcWireNames.grantType, oidcProtocol.grantType, `Only ${oidcProtocol.grantType} is supported`),
    /** The login the session on the auth domain came from. */
    provider: loginSessionParamsFieldSchemas.shape.provider,
    /** The login session on the auth domain, which the session a code is exchanged for is of too. */
    sid: loginSessionParamsFieldSchemas.shape.sid,
    /** A bearer token of the provider's own, see tokens.ts. */
    accessToken: z.string().min(1),
    /** Where a logged out visitor asks to go, see RP-Initiated Logout section 2. */
    postLogoutRedirectUri: z.string().nullable(),
})

/** The token request is a form the client posts, so it is data, made of the very fields of the params. */
export const oidcDataFieldSchemas = z.object({
    grantType: oidcParamsFieldSchemas.shape.grantType,
    clientId: oidcParamsFieldSchemas.shape.clientId,
    redirectUri: oidcParamsFieldSchemas.shape.redirectUri,
    code: oidcParamsFieldSchemas.shape.code,
    codeVerifier: oidcParamsFieldSchemas.shape.codeVerifier,
    /** What a client with a secret proves itself with: a field of the form, or the header of the request as it came. */
    clientSecret: z.string().nullish(),
    authorization: z.string().nullish(),
})
