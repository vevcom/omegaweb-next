import LoginForm from '@/pageKits/auth/components/LoginForm'
import { authLinks, secondLoginCallbackUrl } from '@/pageKits/auth/links'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import { appSignInOf } from '@/auth/sso/appSignIn'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { oidcPaths } from '@/services/auth/oidc/constants'
import { toWire } from '@/services/auth/oidc/wire'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { AppHref } from '@/lib/sites/href'

/**
 * NextAuth sends a failed sign-in to the login page of the domain it ran on, which the proxy
 * serves as this site's, so the error arrives here with no handover.
 */
export function loginPage(config: AuthPagesConfig) {
    const links = authLinks(config)
    return serverPage({
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: ({ searchParams }: PageOperationArgs) => {
            const callbackUrl = QueryParams.callbackUrl.decode(searchParams) ?? links.afterLogin()
            const appSignIn = appSignInOf(new URL(callbackUrl, DomainContext.authOrigin()).searchParams)
            return {
                error: typeof searchParams.error === 'string' ? searchParams.error : null,
                callbackUrl,
                destination: secondLoginCallbackUrl(searchParams),
                appSignIn,
                logout: appSignIn ? logoutOfAppSignIn(callbackUrl) : links.logout(),
            }
        },
        metadata: () => ({ title: 'Logg inn' }),
        render: ({ data }) => <LoginForm
            config={config}
            callbackUrl={data.callbackUrl}
            destination={data.destination}
            appSignIn={data.appSignIn}
            logout={data.logout}
            initialError={data.error}
        />,
    })
}

/**
 * The logout for someone signing in in a site's app. It ends the session here and comes back to the form. The
 * site's logout page would open in the app, which cannot reach this session.
 */
function logoutOfAppSignIn(callbackUrl: AppHref): AppHref {
    const { href } = new URL(callbackUrl, DomainContext.authOrigin())
    return appHref(`${oidcPaths.endSession}?${new URLSearchParams(toWire({ postLogoutRedirectUri: href }))}`)
}
