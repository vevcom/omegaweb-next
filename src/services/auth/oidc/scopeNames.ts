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

export type OidcScope = typeof OIDC_SCOPES[number]

export const isOidcScope = (scope: string): scope is OidcScope => OIDC_SCOPES.some(name => name === scope)
