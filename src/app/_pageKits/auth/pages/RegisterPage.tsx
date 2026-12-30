import RegistrationForm from '@/pageKits/auth/components/RegistrationForm'
import { afterLoginHref } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'

export const registerPage = authPageKit.page({
    route: 'register',
    servedOn: 'auth-domain',
    allowUnregistered: true,
    operation: async ({ searchParams, session, mount, config, routes }) => {
        const callbackUrl = searchParams.callbackUrl ?? afterLoginHref({ mount, config })
        if (!session.user) notFound()
        const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
        if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
        if (!updatedUser.emailVerified) {
            await siteRedirect(routes.registerEmail.query({ callbackUrl }), { servedOn: 'auth-domain' })
        }
        return { updatedUser, callbackUrl }
    },
    metadata: () => ({ title: 'Fullfør registrering' }),
    render: ({ data, mount, config }) => (
        <RegistrationForm pages={{ mount, config }} userData={data.updatedUser} callbackUrl={data.callbackUrl} />
    ),
})
