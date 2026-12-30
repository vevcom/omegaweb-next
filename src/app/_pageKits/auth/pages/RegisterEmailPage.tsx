import EmailRegistrationForm from '@/pageKits/auth/components/EmailRegistrationForm'
import { afterLoginHref } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'

export const registerEmailPage = authPageKit.page({
    route: 'registerEmail',
    servedOn: 'auth-domain',
    allowUnregistered: true,
    operation: async ({ searchParams, session, mount, config, routes }) => {
        const callbackUrl = searchParams.callbackUrl ?? afterLoginHref({ mount, config })
        if (!session.user) notFound()

        const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
        if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
        if (updatedUser.emailVerified) {
            await siteRedirect(routes.register.query({ callbackUrl }), { servedOn: 'auth-domain' })
        }

        const feideLoginMatch = await authServerCapabilities.readFeideLoginMatch({
            params: { userId: session.user.id },
        })
        return { updatedUser, feideLoginMatch, callbackUrl }
    },
    metadata: () => ({ title: 'Registrering' }),
    render: ({ data, mount, config }) => (
        <EmailRegistrationForm
            pages={{ mount, config }}
            user={data.updatedUser}
            feideLoginMatch={data.feideLoginMatch}
            callbackUrl={data.callbackUrl}
        />
    ),
})
