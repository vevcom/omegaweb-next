import '@ow-server-only'
import { SSO_CALLBACK_PATH } from './constants'
import { implementSpecialOidcService } from './implementSpecialService'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'

/**
 * The sites: every domain of one in sites.json is a client, named by its host, which takes the code
 * back at its SSO callback. A domain of Omega's serves every site, so the sign in to it renders as any.
 */
export const siteOidcService = implementSpecialOidcService({
    name: 'Nettsidene',
    listClients: () => DomainContext.configForBrowser().domains.map(({ host, origin }) => ({
        clientId: host,
        callbackAddress: `${origin}${SSO_CALLBACK_PATH}`,
    })),
    findClient: clientId => {
        const domain = DomainContext.domainOfHost(clientId)
        if (!domain) return null
        const site = Site.of(domain.site)
        const redirectUri = `${domain.origin}${SSO_CALLBACK_PATH}`
        return {
            id: domain.host,
            acceptsRedirectUri: uri => uri === redirectUri,
            site,
            rendersSite: other => site.isRoot || other === site,
        }
    },
    scopes: ['openid', 'profile', 'email'],
    forUsersAlone: false,
    takesLoggedOutTo: url => DomainContext.domainOfHost(url.host)?.origin === url.origin,
})
