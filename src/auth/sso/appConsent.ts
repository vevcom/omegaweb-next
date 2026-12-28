import type { AppSignIn } from './appSignIn'

/**
 * The visitor's word that a site's app may be signed in, given by a press on the login form that asked them, see
 * LoginForm. Any app on a phone can take a site's app's address and start its sign in, RFC 8252 section 8.6, so
 * the authorize endpoint sends an app no code without it. It is for one app and one request, see AppSignIn.
 */

/** The cookie it is kept in on the auth domain, `__Host-` prefixed on https so no other host can set it. */
export const appConsentCookieOf = (secure: boolean) => (secure ? '__Host-omega-app-consent' : 'omega-app-consent')

/** Long enough to go on to the authorize endpoint, which the form does at once. */
const MAX_AGE_S = 60

export function consentToApp({ consent }: AppSignIn): void {
    const secure = window.location.protocol === 'https:'
    document.cookie = [
        `${appConsentCookieOf(secure)}=${encodeURIComponent(consent)}`,
        'path=/',
        'samesite=lax',
        `max-age=${MAX_AGE_S}`,
        ...(secure ? ['secure'] : []),
    ].join('; ')
}
