import LoginForm from '@/pageKits/auth/components/LoginForm'
import { afterLoginHref, secondLoginCallback } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'

/**
 * NextAuth sends a failed sign-in to the login page of the domain it ran on, which the proxy
 * serves as this site's, so the error arrives here with no handover.
 */
export const loginPage = authPageKit.page({
    route: 'loginForm',
    servedOn: 'auth-domain',
    allowUnregistered: true,
    operation: ({ searchParams, mount, config }) => ({
        error: searchParams.error,
        callbackUrl: searchParams.callbackUrl ?? afterLoginHref({ mount, config }),
        destination: secondLoginCallback(searchParams),
    }),
    metadata: () => ({ title: 'Logg inn' }),
    render: ({ data, mount, config }) => <LoginForm
        pages={{ mount, config }}
        callbackUrl={data.callbackUrl}
        destination={data.destination}
        initialError={data.error}
    />,
})
