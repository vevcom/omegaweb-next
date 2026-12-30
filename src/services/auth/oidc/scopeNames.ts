/**
 * The mail scope of the OAuth Profile for Open Public Clients (draft-ietf-mailmaint-oauth-public),
 * by which the mail server tells a token for the mailboxes from any other: it refuses one without
 * it. The webmail asks for it because the provider lists it.
 */
export const OIDC_MAIL_SCOPE = 'urn:ietf:params:oauth:scope:mail'

/** Who the user is on the chat, which the chat's sign in asks for. */
export const OIDC_CHAT_ACCOUNT_SCOPE = 'chat_account'

/**
 * The names of the scopes, in the order the discovery document lists them. What each one gives is
 * `oidcScopes` in scopes.ts, which the compiler holds to these names. They are here, apart from the
 * server, so the schemas can read them.
 */
export const OIDC_SCOPES = [
    'openid', 'profile', 'email', OIDC_MAIL_SCOPE, OIDC_CHAT_ACCOUNT_SCOPE, 'roles',
] as const

export type OidcScope = typeof OIDC_SCOPES[number]

/**
 * The names scopes had in the release before, kept until every client asks by the new one: `chat`
 * until the chat's sign in in production, whose config is in vivat, asks for `chat_account`. A
 * scope asked for by its old name is given under it, so the client reads the answer it knows. The
 * discovery document lists the new one alone.
 */
const FORMER_SCOPE_NAMES: ReadonlyMap<string, OidcScope> = new Map([['chat', OIDC_CHAT_ACCOUNT_SCOPE]])

/** The scope a client asks for by `name`, or null for a name the provider does not know. */
export const oidcScopeOf = (name: string): OidcScope | null =>
    OIDC_SCOPES.find(scope => scope === name) ?? FORMER_SCOPE_NAMES.get(name) ?? null
