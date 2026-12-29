import { DomainContext } from '@/lib/sites/context'

/** How long a client has to exchange an authorization code, which it does at once on the way back. */
export const OIDC_CODE_LIFETIME_MS = 2 * 60 * 1000

/** How long an ID token and an access token are good for, in seconds. */
export const OIDC_TOKEN_LIFETIME_S = 60 * 60

/**
 * The one shape of the protocol the provider speaks: the schemas refuse anything else, the discovery
 * document publishes it, the tokens are signed by it, and the sites ask for it.
 */
export const oidcProtocol = {
    /** The authorization code flow, RFC 6749 section 4.1, and nothing else. */
    responseType: 'code',
    responseMode: 'query',
    grantType: 'authorization_code',
    /** PKCE with a hashed verifier, RFC 7636 section 4.2. */
    codeChallengeMethod: 'S256',
    tokenSigningAlgorithm: 'ES256',
    /** Public clients, which prove themselves with PKCE and no secret. */
    tokenEndpointAuthMethod: 'none',
    subjectType: 'public',
} as const

/** The endpoints of the provider, served on the auth domain alone. */
export const oidcPaths = {
    discovery: '/.well-known/openid-configuration',
    authorize: '/api/oidc/authorize',
    token: '/api/oidc/token',
    userinfo: '/api/oidc/userinfo',
    jwks: '/api/oidc/jwks',
    endSession: '/api/oidc/end-session',
} as const

/** Where a site takes the code back, on its own domain. */
export const SSO_CALLBACK_PATH = '/api/sso/callback'

/** The issuer: the origin that signs users in, which every token names and every client checks. */
export const oidcIssuer = () => DomainContext.authOrigin()

/**
 * The mail scope of the OAuth Profile for Open Public Clients (draft-ietf-mailmaint-oauth-public),
 * by which the mail server tells a token for the mailboxes from any other: it refuses one without
 * it. The webmail asks for it because the provider lists it.
 */
export const OIDC_MAIL_SCOPE = 'urn:ietf:params:oauth:scope:mail'

/** The scope the chat's sign in asks for, to be told who the user is on the chat. */
export const OIDC_CHAT_SCOPE = 'chat'

/**
 * The names of the scopes, in the order the discovery document lists them. What each one gives is
 * `oidcScopes` in scopes.ts, which the compiler holds to these names. They are here, apart from the
 * server, so the schemas can read them.
 */
export const OIDC_SCOPES = ['openid', 'profile', 'email', OIDC_MAIL_SCOPE, OIDC_CHAT_SCOPE] as const

/**
 * The parameters of the protocol as they are spelled on the wire, by the fields the schemas name
 * them (schemas.ts). A route reads them off a query or a form with `oidcLib.fromWire`, and a client
 * of the provider writes them with `oidcLib.toWire`, so the spelling is here alone.
 */
export const oidcWireNames = {
    clientId: 'client_id',
    redirectUri: 'redirect_uri',
    responseType: 'response_type',
    scope: 'scope',
    state: 'state',
    nonce: 'nonce',
    codeChallenge: 'code_challenge',
    codeChallengeMethod: 'code_challenge_method',
    code: 'code',
    codeVerifier: 'code_verifier',
    grantType: 'grant_type',
    postLogoutRedirectUri: 'post_logout_redirect_uri',
} as const
