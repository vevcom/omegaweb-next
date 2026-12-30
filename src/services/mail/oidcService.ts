import '@ow-server-only'
import { mailServerWebmail } from '@/lib/mailServerSync/constants'
import { Site } from '@/lib/sites/site'
import { implementSpecialOidcService } from '@/services/auth/oidc/implementSpecialService'
import { oidcLib } from '@/services/auth/oidc/lib'
import { OIDC_MAIL_SCOPE } from '@/services/auth/oidc/scopeNames'

/**
 * Where the webmail takes the code back: its own origin, under the locale of the visitor, see
 * Bulwark's `/<locale>/auth/callback`. Any locale it may have, so the client is not registered anew
 * when it gains one.
 */
const WEBMAIL_CALLBACK_PATH = /^\/[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?\/auth\/callback$/

/** The webmail, named by its host, which is also the mailbox domain. It has no site of its own. */
export const webmailOidcService = implementSpecialOidcService({
    name: 'Webmailen',
    listClients: () => (mailServerWebmail ? [{
        clientId: mailServerWebmail.domain,
        callbackAddress: `${mailServerWebmail.origin}/<språk>/auth/callback`,
    }] : []),
    findClient: clientId => (mailServerWebmail?.domain === clientId ? {
        id: mailServerWebmail.domain,
        acceptsRedirectUri: oidcLib.isCallbackOf(mailServerWebmail.origin, WEBMAIL_CALLBACK_PATH),
        site: Site.root,
        rendersSite: site => site.isRoot,
    } : null),
    scopes: ['openid', 'profile', 'email', OIDC_MAIL_SCOPE],
    forUsersAlone: true,
    takesLoggedOutTo: url => url.origin === mailServerWebmail?.origin,
})
