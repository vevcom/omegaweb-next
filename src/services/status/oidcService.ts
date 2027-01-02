import '@ow-server-only'
import { originAndHostOf } from '@/lib/originAndHostOf'
import { Site } from '@/lib/sites/site'
import { implementSpecialOidcService } from '@/services/auth/oidc/implementSpecialService'

/**
 * The status page of vevcom/status, named by its host. Its roles say what the user may do there, and it is told
 * neither their name nor their email. It has no site of its own.
 */
export const statusOidcService = implementSpecialOidcService({
    name: 'Statussiden',
    listClients: () => {
        const client = statusPageClient()
        return client ? [client] : []
    },
    findClient: clientId => {
        const client = statusPageClient()
        return client?.clientId === clientId ? {
            id: client.clientId,
            acceptsRedirectUri: uri => uri === client.callbackAddress,
            site: Site.root,
            rendersSite: site => site.isRoot,
        } : null
    },
    scopes: ['openid', 'roles'],
    roles: ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'],
    forUsersAlone: true,
})

/**
 * Null while `STATUS_PAGE_URL` is not set. It is read when the provider asks and not when the file is loaded, which the
 * layout of the site does, so a mistyped address fails the provider and not every page.
 */
function statusPageClient() {
    const page = originAndHostOf('STATUS_PAGE_URL')
    return page && { clientId: page.host, callbackAddress: `${page.origin}/api/sign-in/callback` }
}
