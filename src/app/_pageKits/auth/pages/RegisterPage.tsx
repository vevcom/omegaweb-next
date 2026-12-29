import RegistrationForm from '@/pageKits/auth/components/RegistrationForm'
import { afterLoginHref } from '@/pageKits/auth/flowHrefs'
import { authRoutes } from '@/pageKits/auth/routes'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function registerPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).register,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams, session }) => {
            const callbackUrl = searchParams.callbackUrl ?? afterLoginHref(config)
            if (!session.user) notFound()
            const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
            if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
            if (!updatedUser.emailVerified) {
                await siteRedirect(authRoutes(config).registerEmail.query({ callbackUrl }), { servedOn: 'auth-domain' })
            }
            return { updatedUser, callbackUrl }
        },
        metadata: () => ({ title: 'Fullfør registrering' }),
        render: ({ data }) => (
            <RegistrationForm config={config} userData={data.updatedUser} callbackUrl={data.callbackUrl} />
        ),
    })
}
