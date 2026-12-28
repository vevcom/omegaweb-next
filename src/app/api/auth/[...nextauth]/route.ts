import { authOptions, loginProvidersOn } from '@/auth/nextAuth/authOptions'
import { sessionCookieNamesAmong, sessionCookieOf } from '@/auth/nextAuth/sessionCookie'
import { pageInPlaceOfRedirect } from '@/auth/sso/redirectInBrowser'
import { endLoginSessionOf, sidOfCookie } from '@/auth/sso/session'
import { domainContextOf } from '@/app/domainContextOfRequest'
import logger from '@/lib/logger'
import NextAuth from 'next-auth'
import type { NextRequest } from 'next/server'

type RouteContext = { params: Promise<{ nextauth: string[] }> }

/**
 * NextAuth on the domain the request came to, offering the logins of that domain alone. A sign-out it accepts ends the
 * login session before its answer, which clears the cookie, is given. One it refuses is answered with an error when the
 * request's cookie is of a login. A sign in, of any account, ends the login session
 * it takes the place of in the same way, or the sites would still hold that one.
 */
async function handler(request: NextRequest, context: RouteContext): Promise<Response> {
    const providers = loginProvidersOn(domainContextOf(request))
    const answer: unknown = await NextAuth(request, context, { ...authOptions, providers })
    if (!(answer instanceof Response)) throw new Error('NextAuth gave no response')
    const response = loginFormInBrowser(answer, request) ?? answer

    const { nextauth: [action] } = await context.params
    if (action !== 'signout' && action !== 'callback') return response
    // NextAuth checks the csrf token, and clears the cookie at a sign-out only when it is right.
    if (!setsSessionCookie(response, request)) {
        const refused = action === 'signout' && request.method === 'POST' && await sidOfCookie(request) !== null
        return refused ? failed('Du ble ikke logget ut. Prøv igjen.') : response
    }
    try {
        await endLoginSessionOf(request)
    } catch (error) {
        logger.error('A login session could not be ended', { action, error })
        return failed(action === 'signout' ? 'Du ble ikke logget ut. Prøv igjen.' : 'Du ble ikke logget inn. Prøv igjen.')
    }
    return response
}

export { handler as GET, handler as POST }

/** What a browser gets in place of NextAuth's redirect to the login form, as when Feide refuses, or null. */
function loginFormInBrowser(answer: Response, request: NextRequest): Response | null {
    const location = answer.headers.get('location')
    if (request.method !== 'GET' || !location) return null
    const url = new URL(location, domainContextOf(request).origin() ?? request.nextUrl)
    if (url.pathname !== authOptions.pages?.signIn) return null
    const page = pageInPlaceOfRedirect(request, url)
    answer.headers.getSetCookie().forEach(cookie => page?.headers.append('set-cookie', cookie))
    return page
}

function setsSessionCookie(response: Response, request: Request) {
    const names = response.headers.getSetCookie().map(cookie => cookie.split('=')[0])
    return sessionCookieNamesAmong(sessionCookieOf(request.headers).name, names).length > 0
}

/** In plain text, so that `signOut` and `signIn` of next-auth/react throw: they take any JSON for NextAuth's answer. */
function failed(message: string) {
    return new Response(message, {
        status: 500,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
    })
}
