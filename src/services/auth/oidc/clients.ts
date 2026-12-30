import '@ow-server-only'
import { oidcIssuer } from './constants'
import { oidcRoleOperations } from './roles/operations'
import { OIDC_CLIENT_ID } from './services/constants'
import { assertOidcCredentials } from './services/credentials'
import { oidcServiceOperations } from './services/operations'
import { specialOidcClientOf, specialOidcServices } from './specialServices'
import { Site } from '@/lib/sites/site'
import type { OidcClient } from './implementSpecialService'

/**
 * The client a client id names, or null for one no service knows. A special service is asked first,
 * so it has its id whatever the table holds, and answers without the table being read.
 */
export async function oidcClientOf(clientId: string): Promise<OidcClient | null> {
    return specialOidcClientOf(clientId) ?? await dynamicOidcClientOf(clientId)
}

/**
 * Whether a logged out visitor may be sent to `uri`: a url one of the special services takes them at,
 * or of the provider itself. The dynamic services declare no such url, so none is sent to them.
 */
export function isPostLogoutRedirectUri(uri: string): boolean {
    const url = URL.parse(uri)
    if (!url) return false
    return url.origin === oidcIssuer() || specialOidcServices.some(service => service.takesLoggedOutTo(url))
}

async function dynamicOidcClientOf(clientId: string): Promise<OidcClient | null> {
    if (!OIDC_CLIENT_ID.test(clientId)) return null
    const service = await oidcServiceOperations.internal.readByClientId.internalCall({ params: { clientId } })
    return service && {
        id: service.clientId,
        acceptsRedirectUri: uri => service.redirectUris.includes(uri),
        site: Site.root,
        rendersSite: site => site.isRoot,
        scopes: service.scopes,
        forUsersAlone: true,
        authenticate: sent => assertOidcCredentials(service, sent),
        rolesOf: userId => oidcRoleOperations.internal.readNamesForService.internalCall({
            params: { serviceId: service.id, userId },
        }),
    }
}
