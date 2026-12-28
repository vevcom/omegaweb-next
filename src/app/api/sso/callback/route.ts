import { domainContextOf, redirectUrlFor } from '@/app/domainContextOfRequest'
import { Session } from '@/auth/session/Session'
import { ssoRedirectUri } from '@/auth/sso/authorize'
import { startSession } from '@/auth/sso/session'
import { clearSsoStateCookie, readSsoStateCookie, ssoCookieOf } from '@/auth/sso/stateCookie'
import { sessionCookieOf } from '@/auth/nextAuth/sessionCookie'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { Smorekopp } from '@/services/error'
import { authLinks } from '@/pageKits/auth/links'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { isFromAppOf } from '@/lib/nativeApp/userAgent'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import logger from '@/lib/logger'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Where the auth domain sends the browser back with a code, see the start route. The code is
 * exchanged in process, since the provider is this same app, and the session it names is started
 * on this domain. A sign in that went wrong lands the visitor on the site's frontpage, since landing
 * on the page they wanted would only send them round again. They are signed out there, or as whoever
 * the site's session was of already: that one is left as it was. An answer to no sign in begun here is
 * refused with a line of text, except in the site's app, which has no address bar to leave it by and is
 * sent to its sign in page.
 */
export async function GET(request: NextRequest) {
    const context = domainContextOf(request)
    const { secure } = sessionCookieOf(request.headers)
    const stored = readSsoStateCookie(request.cookies.get(ssoCookieOf(secure).name)?.value)
    const domain = DomainContext.domainOfHost(context.domain)
    const query = request.nextUrl.searchParams
    const startsAgainInApp = isFromAppOf(domain, request.headers) && query.get('state') !== stored?.state
    if (domain && startsAgainInApp) {
        const appLogin = authLinks(authPagesOf(Site.of(domain.site))).appLogin()
        const response = NextResponse.redirect(redirectUrlFor(request, appLogin))
        // Without it the page says so. With it the page would open the sign in again by itself.
        clearSsoStateCookie(response, secure)
        return response
    }
    if (!stored || !domain) {
        return new NextResponse('Innloggingen startet ikke her, eller for lenge siden. Prøv igjen.', {
            status: 400,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
        })
    }
    if (query.get('state') !== stored.state) {
        return new NextResponse('Innloggingen hører ikke til denne nettleseren.', {
            status: 400,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
        })
    }

    const landOn = (href: typeof stored.callbackUrl) => {
        const url = redirectUrlFor(request, href)
        const opensInApp = domain.app && !isFromAppOf(domain, request.headers)
        const response = opensInApp ? goOnFromHere(request, url) : NextResponse.redirect(url)
        clearSsoStateCookie(response, secure)
        return response
    }
    const frontpage = appHref(Site.ofPath(stored.callbackUrl).pagesPath('') || '/')

    const code = query.get('code')
    if (!code) {
        logger.warn('The auth domain refused a sign in', {
            error: query.get('error'),
            description: query.get('error_description'),
        })
        return landOn(frontpage)
    }
    try {
        const grant = await oidcOperations.exchangeCode({
            params: {
                clientId: domain.host,
                redirectUri: ssoRedirectUri(domain, stored),
                code,
                codeVerifier: stored.codeVerifier,
            },
            session: Session.empty(),
        })
        if (grant.nonce !== stored.nonce) {
            logger.warn('A sign in came back with another nonce than it left with')
            return landOn(frontpage)
        }
        const response = landOn(stored.callbackUrl)
        await startSession(response, request, grant)
        return response
    } catch (error) {
        if (!(error instanceof Smorekopp)) throw error
        logger.warn('A sign in could not be completed', { errorCode: error.errorCode, errors: error.errors })
        return landOn(frontpage)
    }
}

/**
 * Sends a browser on by a page of this domain. A phone's browser may open a redirect that comes from another domain,
 * as the login's here does, in the site's app, which is not signed in. It stays for a page that is already on
 * the address it goes to, by its domain and, in Chrome, by whether the app opens it. So the page takes the address first.
 */
function goOnFromHere(request: NextRequest, url: URL): NextResponse {
    const nonce = request.headers.get('content-security-policy')?.match(/'nonce-([^']+)'/)?.[1] ?? ''
    const target = JSON.stringify(url.href).replaceAll('<', '\\u003c')
    const href = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    return new NextResponse(`<!DOCTYPE html>
<html lang="nb"><title>Logger inn</title><meta name="viewport" content="width=device-width">
<script nonce="${nonce}">
const target = ${target}
if (new URL(target).origin === location.origin) {
    history.replaceState(null, '', target)
    location.reload()
} else location.replace(target)
</script>
<a href="${href}">Fortsett</a></html>
`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
}
