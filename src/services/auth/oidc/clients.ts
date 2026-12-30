import '@ow-server-only'
import { oidcIssuer } from './constants'
import { siteOidcService } from './siteService'
import { chatOidcService } from '@/services/chat/oidcService'
import { webmailOidcService } from '@/services/mail/oidcService'
import type { OidcClient, SpecialOidcService } from './implementSpecialService'

/** Every service that signs its users in through the provider. A client id is the first's that knows it. */
const specialOidcServices: readonly SpecialOidcService[] = [
    webmailOidcService,
    chatOidcService,
    siteOidcService,
]

/** The client a client id names, or null for one no service knows. */
export function oidcClientOf(clientId: string): OidcClient | null {
    for (const service of specialOidcServices) {
        const client = service.clientOf(clientId)
        if (client) return client
    }
    return null
}

/** Whether a logged out visitor may be sent to `uri`: a url one of the services takes them at, or of the provider itself. */
export function isPostLogoutRedirectUri(uri: string): boolean {
    const url = URL.parse(uri)
    if (!url) return false
    return url.origin === oidcIssuer() || specialOidcServices.some(service => service.takesLoggedOutTo(url))
}
