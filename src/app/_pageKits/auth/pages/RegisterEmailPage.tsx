import EmailRegistrationForm from '@/pageKits/auth/components/EmailRegistrationForm'
import { afterLoginHref } from '@/pageKits/auth/flowHrefs'
import { authRoutes } from '@/pageKits/auth/routes'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function registerEmailPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).registerEmail,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams, session }) => {
            const callbackUrl = searchParams.callbackUrl ?? afterLoginHref(config)
            if (!session.user) notFound()

            const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
            if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
            if (updatedUser.emailVerified) {
                await siteRedirect(authRoutes(config).register.query({ callbackUrl }), { servedOn: 'auth-domain' })
            }

            const feideLoginMatch = await authServerCapabilities.readFeideLoginMatch({
                params: { userId: session.user.id },
            })
            return { updatedUser, feideLoginMatch, callbackUrl }
        },
        metadata: () => ({ title: 'Registrering' }),
        render: ({ data }) => (
            <EmailRegistrationForm
                config={config}
                user={data.updatedUser}
                feideLoginMatch={data.feideLoginMatch}
                callbackUrl={data.callbackUrl}
            />
        ),
    })
}
