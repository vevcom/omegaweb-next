import { asNextRequest, oauthErrorResponse, oauthErrorOf, providerRoute } from '@/app/api/oidc/provider'
import { apiHandler } from '@/api/apiHandler'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { oidcClientOf } from '@/services/auth/oidc/clients'
import { fromWire } from '@/services/auth/oidc/wire'
import { appConsentCookieOf } from '@/auth/sso/appConsent'
import { appSignInOf } from '@/auth/sso/appSignIn'
import { redirectInBrowser } from '@/auth/sso/redirectInBrowser'
import { readSessionToken, sessionFromCookie } from '@/auth/sso/session'
import { sessionCookieOf } from '@/auth/nextAuth/sessionCookie'
import { authLinks } from '@/pageKits/auth/links'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { domainContextOf } from '@/app/domainContextOfRequest'
import { isFromAppOf } from '@/lib/nativeApp/userAgent'
import { DomainContext } from '@/lib/sites/context'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import { Site, siteNameSchema } from '@/lib/sites/site'
import { Smorekopp } from '@/services/error'
import { NextResponse } from 'next/server'
import type { ApiError } from '@/api/apiHandler'
import type { NextRequest } from 'next/server'

/**
 * The authorization endpoint, RFC 6749 section 4.1.1 with the PKCE of RFC 7636: a client sends the
 * browser here to have its visitor signed in. A visitor with a session on this domain is sent back
 * to the client with a code for it, once they have said so when the client is an app. One without is
 * sent to the login page, in the layout of the site they came from, and comes back here once through it.
 */
export const GET = providerRoute(apiHandler({
    serviceOperation: oidcOperations.issueCode,
    session: request => sessionFromCookie(asNextRequest(request)),
    query: async (query, request) => {
        const token = await readSessionToken(asNextRequest(request))
        if (!token || appAsksUnseen(asNextRequest(request))) {
            throw new Smorekopp('UNAUTHENTICATED', 'Logg inn for å fortsette')
        }
        return {
            provider: token.provider,
            sid: token.sid,
            ...fromWire(name => query.get(name), [
                'clientId', 'redirectUri', 'responseType', 'scope', 'state', 'nonce', 'codeChallenge', 'codeChallengeMethod',
            ]),
        }
    },
    respond: ({ redirectUri, code, state }, request) => {
        const response = NextResponse.redirect(withParams(redirectUri, { code, state }))
        const consent = consentCookieOf(asNextRequest(request))
        // It was for this code.
        if (consent.value) response.cookies.set(consent.name, '', { maxAge: 0, path: '/', secure: consent.secure })
        return response
    },
    respondError: (error, request) => respondAuthorizeError(error, asNextRequest(request)),
}))

/**
 * Whether an app asks for a code the visitor has not said it may have. One who is signed in already is then sent
 * to the login form too, which says who they are and that an app asks, and lets them go on. No app asks from its
 * own web view, where only a link another app had it open would.
 */
function appAsksUnseen(request: NextRequest): boolean {
    const signIn = appSignInOf(request.nextUrl.searchParams)
    if (!signIn) return false
    if (isFromAppOf(domainContextOf(request).siteDomain(), request.headers)) return true
    return consentCookieOf(request).value !== signIn.consent
}

function consentCookieOf(request: NextRequest) {
    const { secure } = sessionCookieOf(request.headers)
    const name = appConsentCookieOf(secure)
    return { name, secure, value: request.cookies.get(name)?.value }
}

function withParams(uri: string, params: Record<string, string | null>): URL {
    const url = new URL(uri)
    for (const [name, value] of Object.entries(params)) {
        if (value !== null) url.searchParams.set(name, value)
    }
    return url
}

/**
 * A failure goes back to the client with the code of section 4.1.2.1, as long as the client and
 * its redirect uri are known: nothing is sent to a uri the client has not registered, so those two
 * mistakes are answered here. No session is no failure of the client's: the visitor goes to the
 * login page, in the layout of the site the client named among those it serves, and comes back.
 */
function respondAuthorizeError(error: ApiError, request: NextRequest): Response {
    const query = request.nextUrl.searchParams
    const { clientId, redirectUri, state } = fromWire(name => query.get(name), ['clientId', 'redirectUri', 'state'])
    const client = oidcClientOf(clientId ?? '')
    if (!redirectUri || !client?.acceptsRedirectUri(redirectUri)) {
        return oauthErrorResponse({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Unknown client_id, or a redirect_uri it has not registered' }],
        })
    }
    if (error.errorCode === 'UNAUTHENTICATED') {
        const requestedSite = siteNameSchema.safeParse(query.get('site'))
        const site = requestedSite.success && client.rendersSite(Site.of(requestedSite.data))
            ? Site.of(requestedSite.data)
            : client.site
        const here = appHref(`${request.nextUrl.pathname}${request.nextUrl.search}`)
        // Handed on to the form and nothing else: it never decides where a code goes.
        const destinationParam = query.get(QueryParams.destination.name) ?? undefined
        const destination = QueryParams.destination.decodeValue(destinationParam) ?? undefined
        const form = authLinks(authPagesOf(site)).loginForm({ callbackUrl: here, destination })
        return redirectInBrowser(request, new URL(DomainContext.authDomainUrl(form)))
    }
    const { error: code, description } = oauthErrorOf(error)
    return NextResponse.redirect(withParams(redirectUri, { error: code, error_description: description, state }))
}
