import '@ow-server-only'
import { SSO_DESTINATION_MAX_ENCODED_LENGTH, SSO_SCOPE } from './constants'
import { codeChallengeOf } from './stateCookie'
import { SSO_CALLBACK_PATH, oidcPaths, oidcProtocol } from '@/services/auth/oidc/constants'
import { toWire } from '@/services/auth/oidc/wire'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { SsoState } from './stateCookie'
import type { SiteApp, SiteDomain } from '@/lib/sites/domainConfig'

/** The authorize endpoint on the auth domain, asked to sign a visitor of `domain` in and send them back with a code. */
export function ssoAuthorizeUrl(domain: SiteDomain, state: SsoState): URL {
    const { callbackUrl } = state
    const authorize = new URL(oidcPaths.authorize, DomainContext.authOrigin())
    authorize.search = new URLSearchParams({
        ...toWire({
            responseType: oidcProtocol.responseType,
            clientId: domain.host,
            redirectUri: ssoRedirectUri(domain, state),
            scope: SSO_SCOPE,
            state: state.state,
            nonce: state.nonce,
            codeChallenge: codeChallengeOf(state.codeVerifier),
            codeChallengeMethod: oidcProtocol.codeChallengeMethod,
        }),
        // Our own parameters: the login renders in the layout of the site the visitor was on, and
        // knows the page they were going to, for the site's second login, unless it is too long to carry.
        site: Site.ofPath(callbackUrl).name,
        ...(encodeURIComponent(callbackUrl).length <= SSO_DESTINATION_MAX_ENCODED_LENGTH
            ? { [QueryParams.destination.name]: callbackUrl }
            : {}),
    }).toString()
    return authorize
}

/** Where the code of a sign in is sent, which its exchange must name again. */
export function ssoRedirectUri(domain: SiteDomain, { inApp }: Pick<SsoState, 'inApp'>): string {
    return inApp && domain.app ? appRedirectUri(domain.app) : siteRedirectUri(domain)
}

/** Where a site's domain takes the code back. */
export function siteRedirectUri(domain: SiteDomain): string {
    return `${domain.origin}${SSO_CALLBACK_PATH}`
}

/**
 * Where the phone opens a site's app with the code: an address whose scheme is the app's id, RFC 8252
 * section 7.1. The app goes on to the site's own callback with it, see AppLogin.
 */
export function appRedirectUri(app: SiteApp): string {
    return `${app.id}:${SSO_CALLBACK_PATH}`
}
