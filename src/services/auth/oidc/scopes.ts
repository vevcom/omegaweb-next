import '@ow-server-only'
import { OIDC_CHAT_ACCOUNT_SCOPE, OIDC_MAIL_SCOPE, OIDC_SCOPES, oidcScopeOf } from './scopeNames'
import { userOperations } from '@/services/users/operations'
import { chatUserOperations } from '@/services/chat/users/operations'
import type { OidcClient } from './implementSpecialService'
import type { OidcScope } from './scopeNames'
import type { UserFiltered } from '@/services/users/types'
import type { Awaitable } from '@/lib/awaitable'

/** What a claim says: a string, or a list, as `roles` is. */
export type ClaimValue = string | string[]

/** The client the claims are for, as far as they differ between clients. */
type ClaimsClient = Pick<OidcClient, 'rolesOf'>

/** How a claim is read for the user the token is about, and the client that is told. */
type ClaimResolver = (user: UserFiltered, client: ClaimsClient) => Awaitable<ClaimValue>

type OidcScopeDefinition = {
    /** The claims the scope gives, and how each is read. */
    claims: Record<string, ClaimResolver>,
}

/**
 * The scopes a client may ask for: the claims each gives and how each is read. Which scopes a
 * client may have is said by its service, see implementSpecialService.ts. A scope's name is written
 * in OIDC_SCOPES and here, and the compiler holds the two to the same names. A claim is declared
 * here alone. The claims the discovery document lists and what {@link userClaims} resolves follow
 * from them. The claims go in the ID token, the access token and the userinfo response alike.
 */
export const oidcScopes = {
    /** Who signed in, as `sub`, which every token carries and so no claim here repeats. */
    openid: { claims: {} },
    /** The standard claims of OpenID Connect Core section 5.4 that name the user. */
    profile: {
        claims: {
            preferred_username: user => user.username,
            name: user => `${user.firstname} ${user.lastname}`,
            given_name: user => user.firstname,
            family_name: user => user.lastname,
        },
    },
    email: {
        claims: { email: user => user.email },
    },
    /**
     * What makes a token one the mail server takes. It says nothing about the user: which mailboxes
     * they may open is not in the token, the mail server sync writes it to the server, see
     * src/lib/mailServerSync/memberships.ts.
     */
    [OIDC_MAIL_SCOPE]: { claims: {} },
    /**
     * Who the user is on the chat: the localpart of their Matrix id, which the chat's sign in makes
     * their account by. The application decides it, see src/services/chat/users, so the homeserver
     * never names a user itself. The user has it by the time a token is made, since the code the
     * token is traded for gave it to them, see src/services/chat/oidcService.ts.
     */
    [OIDC_CHAT_ACCOUNT_SCOPE]: {
        claims: {
            chat_localpart: async user =>
                (await chatUserOperations.read.internalCall({ params: { userId: user.id } })).localpart,
        },
    },
    /** The names of the roles that the client reads and the user has, an empty list where there are none. */
    roles: {
        claims: { roles: (user, client) => client.rolesOf(user.id) },
    },
} as const satisfies Record<OidcScope, OidcScopeDefinition>

/** Every claim a token may carry: the subject, and the claims of the scopes. */
export const OIDC_CLAIMS = ['sub', ...OIDC_SCOPES.flatMap(scope => Object.keys(oidcScopes[scope].claims))]

/** The claims of a user, by name. */
export type UserClaims = Record<string, ClaimValue>

/**
 * What the scopes asked for tell the client about a user: the claims of each, resolved for them. The
 * subject is not among them.
 */
export async function userClaims(
    userId: number, scopes: readonly string[], client: ClaimsClient,
): Promise<UserClaims> {
    const user = await userOperations.read.internalCall({ params: { id: userId } })
    const resolvers = scopes
        .map(oidcScopeOf)
        .filter(scope => scope !== null)
        .flatMap(scope => Object.entries(oidcScopes[scope].claims) as [string, ClaimResolver][])
    const claims = await Promise.all(
        resolvers.map(async ([claim, resolve]) => [claim, await resolve(user, client)] as const)
    )
    return Object.fromEntries(claims)
}
