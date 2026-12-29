import { SSO_CALLBACK_PATH } from '@/services/auth/oidc/constants'

type SignInUnderWay = {
    /** The authorize endpoint the tab was opened at. */
    authorizeUrl: string,
    /** The app's own address, which the auth domain sends the code to. */
    redirectUri: string,
}

/**
 * The site's callback with what the auth domain sent the app, or null for any other address the app is opened
 * at. That may be the end of an earlier sign in: the phone keeps an address until a page listens for one.
 */
export function ssoCallbackOfAppUrl(url: string, { authorizeUrl, redirectUri }: SignInUnderWay): string | null {
    if (!url.startsWith(`${redirectUri}?`)) return null
    const stateOf = (address: string) => new URL(address).searchParams.get('state')
    if (stateOf(url) !== stateOf(authorizeUrl)) return null
    return `${SSO_CALLBACK_PATH}${url.slice(redirectUri.length)}`
}
