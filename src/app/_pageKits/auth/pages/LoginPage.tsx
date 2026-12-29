import LoginForm from '@/pageKits/auth/components/LoginForm'
import { afterLoginHref, secondLoginCallback } from '@/pageKits/auth/flowHrefs'
import { authRoutes } from '@/pageKits/auth/routes'
import { serverPage } from '@/app/ServerPage'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

/**
 * NextAuth sends a failed sign-in to the login page of the domain it ran on, which the proxy
 * serves as this site's, so the error arrives here with no handover.
 */
export function loginPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).loginForm,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: ({ searchParams }) => ({
            error: searchParams.error,
            callbackUrl: searchParams.callbackUrl ?? afterLoginHref(config),
            destination: secondLoginCallback(searchParams),
        }),
        metadata: () => ({ title: 'Logg inn' }),
        render: ({ data }) => <LoginForm
            config={config}
            callbackUrl={data.callbackUrl}
            destination={data.destination}
            initialError={data.error}
        />,
    })
}
