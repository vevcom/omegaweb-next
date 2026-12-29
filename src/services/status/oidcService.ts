import '@ow-server-only'
import { statusPage } from './constants'
import { Site } from '@/lib/sites/site'
import { implementSpecialOidcService } from '@/services/auth/oidc/implementSpecialService'

const client = statusPage && {
    clientId: statusPage.host,
    callbackAddress: `${statusPage.origin}/api/sign-in/callback`,
}

/**
 * The status page of vevcom/status, named by its host. Its roles say what the user may do there, and it is told
 * neither their name nor their email. It has no site of its own.
 */
export const statusOidcService = implementSpecialOidcService({
    name: 'Statussiden',
    listClients: () => (client ? [client] : []),
    findClient: clientId => (client?.clientId === clientId ? {
        id: client.clientId,
        acceptsRedirectUri: uri => uri === client.callbackAddress,
        site: Site.root,
        rendersSite: site => site.isRoot,
    } : null),
    scopes: ['openid', 'roles'],
    roles: ['STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES'],
    forUsersAlone: true,
})
