import '@ow-server-only'
import { oidcRoleOperations } from './roles/operations'
import type { OidcScope } from './scopeNames'
import type { Site } from '@/lib/sites/site'
import type { Caller } from '@/services/serviceOperation'
import type { Awaitable } from '@/lib/awaitable'
import type { SpecialOidcRole } from '@/prisma-generated-pn-types'

/**
 * A service that signs its users in through the provider, declared in code by the service that owns
 * it. Nothing on the site changes it. It is a public client, which proves itself with PKCE rather
 * than a secret. The provider knows it by its place in `specialOidcServices` alone.
 */
export function implementSpecialOidcService({
    name,
    listClients,
    findClient,
    roles = [],
    takesLoggedOutTo = () => false,
    ...everyClient
}: SpecialOidcServiceDeclaration): SpecialOidcService {
    return {
        name,
        scopes: everyClient.scopes,
        roles,
        listClients,
        clientOf: clientId => {
            const client = findClient(clientId)
            return client && {
                ...client,
                ...everyClient,
                // It has no secret, so what it may send as one is not read.
                authenticate: () => undefined,
                rolesOf: userId => oidcRoleOperations.internal.readNamesAmongSpecial.internalCall({
                    params: { special: [...roles], userId },
                }),
            }
        },
        takesLoggedOutTo,
    }
}

type SpecialOidcServiceDeclaration = OidcServiceTerms & {
    /** What the service is called where the administrators see it. */
    name: string,
    /** The clients of the service, told in words. None while it is not set up. */
    listClients: () => ListedOidcClient[],
    /** The client of the service that `clientId` names. Null for any other id, and for all while it is not set up. */
    findClient: (clientId: string) => FoundOidcClient | null,
    /** The special roles it reads, which it is told of by the scope `roles`. None when left out. */
    roles?: readonly SpecialOidcRole[],
    /** Whether a visitor who has logged out may be sent to `url`. To none when left out. */
    takesLoggedOutTo?: (url: URL) => boolean,
}

export type SpecialOidcService = {
    name: string,
    scopes: readonly OidcScope[],
    roles: readonly SpecialOidcRole[],
    listClients: () => ListedOidcClient[],
    clientOf: (clientId: string) => OidcClient | null,
    takesLoggedOutTo: (url: URL) => boolean,
}

type ListedOidcClient = { clientId: string, callbackAddress: string }

export type OidcClient = FoundOidcClient & OidcServiceTerms & {
    /** Throws unless what the client sent with a token request proves who it is. Its PKCE is checked apart from this. */
    authenticate: (sent: SentOidcCredentials) => void,
    /** The names of the roles the client reads that the user has. */
    rolesOf: (userId: number) => Awaitable<string[]>,
}

/** What a token request says of its client, see RFC 6749 section 2.3.1. */
export type SentOidcCredentials = {
    clientId: string,
    clientSecret?: string | null,
    /** The Authorization header, as it came. */
    authorization?: string | null,
}

/** What may differ between the clients of one service, as between the sites' domains. */
type FoundOidcClient = {
    /** The client_id: the host the client is reached by. */
    id: string,
    /** Whether the provider may send a code to `uri`: only to one the client registered, see RFC 6749 section 3.1.2. */
    acceptsRedirectUri: (uri: string) => boolean,
    /** The site whose layout the sign in renders in, when the request names none. */
    site: Site,
    /** Whether the sign in may render in the layout of `site`. */
    rendersSite: (site: Site) => boolean,
}

/** What holds for every client of a service. */
type OidcServiceTerms = {
    /** The scopes a client may be given, whose claims are in scopes.ts. Others it asks for are left out. */
    scopes: readonly OidcScope[],
    /** Whether only a user is signed in, for a service that knows no other account: the tokens it takes name a user. */
    forUsersAlone: boolean,
    /**
     * What signing in sets up for the user, before the client is given a code. It runs at every
     * sign in, as the user, so it does nothing the second time.
     */
    beforeCode?: (userId: number, caller: Caller) => Promise<unknown>,
}
