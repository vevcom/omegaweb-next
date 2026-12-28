import AppLogin from '@/pageKits/auth/components/AppLogin'
import { authLinks } from '@/pageKits/auth/links'
import { ssoAuthorizeUrl, ssoRedirectUri } from '@/auth/sso/authorize'
import { readSsoStateCookie, ssoCookieOf } from '@/auth/sso/stateCookie'
import { sessionCookieOf } from '@/auth/nextAuth/sessionCookie'
import { domainContextOfRequest } from '@/app/domainContextOfRequest'
import { serverPage } from '@/app/ServerPage'
import { DomainContext } from '@/lib/sites/context'
import SiteLink from '@/components/SiteLink/SiteLink'
import { cookies, headers } from 'next/headers'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

/**
 * Where the start route sends the app's web view, which stays here while the visitor signs in in a tab of
 * the phone's browser. Feide does not want its login shown in a web view.
 */
export function appLoginPage(config: AuthPagesConfig) {
    const links = authLinks(config)
    return serverPage({
        allowUnregistered: true,
        operation: async () => {
            const cookie = ssoCookieOf(sessionCookieOf(await headers()).secure)
            const state = readSsoStateCookie((await cookies()).get(cookie.name)?.value)
            const domain = DomainContext.domainOfHost((await domainContextOfRequest()).domain)
            if (!state?.inApp || !domain) return null
            return {
                authorizeUrl: ssoAuthorizeUrl(domain, state).href,
                redirectUri: ssoRedirectUri(domain, state),
                again: links.login({ callbackUrl: state.callbackUrl }),
            }
        },
        metadata: () => ({ title: 'Logg inn' }),
        render: ({ data: signIn }) => (signIn ? <AppLogin {...signIn} /> : <>
            <p>Innloggingen startet ikke her, eller for lenge siden.</p>
            <SiteLink href={links.login()}>Logg inn</SiteLink>
        </>),
    })
}
