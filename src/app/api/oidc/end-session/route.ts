import { NO_STORE, asNextRequest, providerRoute } from '@/app/api/oidc/provider'
import { apiHandler } from '@/api/apiHandler'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { fromWire } from '@/services/auth/oidc/wire'
import { texts } from '@/auth/sso/texts'
import { pickTextOfRequest } from '@/auth/session/readLanguageCookie'
import { endSession, logoutSession, sidOfCookie } from '@/auth/sso/session'
import { getHttpErrorCode } from '@/services/error'
import { NextResponse } from 'next/server'

/**
 * The end session endpoint of OpenID Connect RP-Initiated Logout: a site that has logged its visitor
 * out sends the browser here to end the session on the auth domain too, so the next sign in asks
 * for credentials again. The login session it is of ends with it, and so the session on every site.
 * The visitor is sent on to the uri the site gave, when it is one of ours. Where the login session cannot be
 * ended they are told so, and keep the cookie, so that they can try again.
 */
export const GET = providerRoute(apiHandler({
    serviceOperation: oidcOperations.endSession,
    session: request => logoutSession(asNextRequest(request)),
    query: async (query, request) => ({
        ...fromWire(name => query.get(name), ['postLogoutRedirectUri']),
        sid: await sidOfCookie(asNextRequest(request)),
    }),
    respond: ({ redirectTo }, request) => {
        const response = NextResponse.redirect(redirectTo)
        endSession(response, request)
        return response
    },
    respondError: ({ errorCode }, request) => new NextResponse(
        pickTextOfRequest(asNextRequest(request))(texts.notLoggedOut),
        { status: getHttpErrorCode(errorCode), headers: { ...NO_STORE, 'content-type': 'text/plain; charset=utf-8' } },
    ),
}))
