import '@ow-server-only'
import { siteOidcService } from './siteService'
import { chatOidcService } from '@/services/chat/oidcService'
import { webmailOidcService } from '@/services/mail/oidcService'
import { statusOidcService } from '@/services/status/oidcService'
import type { OidcClient, SpecialOidcService } from './implementSpecialService'

/** Every service the code declares. A client id is the first's that knows it. */
export const specialOidcServices: readonly SpecialOidcService[] = [
    webmailOidcService,
    chatOidcService,
    statusOidcService,
    siteOidcService,
]

/** The client of a special service that a client id names, or null for one none of them knows. */
export function specialOidcClientOf(clientId: string): OidcClient | null {
    for (const service of specialOidcServices) {
        const client = service.clientOf(clientId)
        if (client) return client
    }
    return null
}
