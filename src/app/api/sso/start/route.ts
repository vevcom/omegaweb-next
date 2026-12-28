import { domainContextOf, redirectUrlFor } from '@/app/domainContextOfRequest'
import { ssoAuthorizeUrl } from '@/auth/sso/authorize'
import { ssoStartHref } from '@/auth/sso/links'
import { redirectInBrowser } from '@/auth/sso/redirectInBrowser'
import { readSessionToken } from '@/auth/sso/session'
import { newSsoState, setSsoStateCookie } from '@/auth/sso/stateCookie'
import { sessionCookieOf } from '@/auth/nextAuth/sessionCookie'
import { authLinks } from '@/pageKits/auth/links'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { DomainContext, isAppWidePath } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import { isFromAppOf } from '@/lib/nativeApp/userAgent'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Where a site sends a visitor to sign in, see ssoStartHref. On a site's domain it remembers where
 * the visitor was going, in a cookie, and sends the browser to the authorize endpoint on the auth
 * domain, which sends it back to the callback with a code. It does so for one with a session on the
 * site too: who is signed in is held on the auth domain, and the site's session may be of an earlier
 * login. On the auth domain itself there is no code to fetch: a visitor with a session goes on, anyone
 * else goes to the login form. A domain set apart for signing in serves no page, so from there the
 * visitor is sent to the start route of the domain their page is on. The site's app goes to a page of its
 * own for the sign in, see appLoginPage, and never to the form in its web view, on the auth domain either.
 */
export async function GET(request: NextRequest) {
    const context = domainContextOf(request)
    const callbackUrl = QueryParams.callbackUrl.decode(Object.fromEntries(request.nextUrl.searchParams)) ?? appHref('/')
    const site = Site.ofPath(callbackUrl)

    if (context.isDedicatedAuthDomain() && !isAppWidePath(callbackUrl)) {
        return NextResponse.redirect(`${DomainContext.originOfSite(site)}${ssoStartHref(callbackUrl)}`)
    }
    const domain = DomainContext.domainOfHost(context.domain)
    const inApp = isFromAppOf(domain, request.headers)
    if (context.isAuthDomain()) {
        if (await readSessionToken(request)) return redirectInBrowser(request, redirectUrlFor(request, callbackUrl))
        const form = authLinks(authPagesOf(site)).loginForm({ callbackUrl })
        if (!inApp) return NextResponse.redirect(DomainContext.authDomainUrl(form))
    }

    if (!domain) return new NextResponse('Not found', { status: 404, headers: { 'content-type': 'text/plain' } })
    const state = newSsoState(callbackUrl, { inApp })
    // The app's own site's page, whichever site is asked for: the state cookie is of this domain.
    const response = NextResponse.redirect(inApp
        ? redirectUrlFor(request, authLinks(authPagesOf(Site.of(domain.site))).appLogin())
        : ssoAuthorizeUrl(domain, state))
    setSsoStateCookie(response, sessionCookieOf(request.headers).secure, state)
    return response
}
