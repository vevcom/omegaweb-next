import RegistrationForm from '@/pageKits/auth/components/RegistrationForm'
import { texts } from '@/pageKits/auth/texts'
import { authLinks } from '@/pageKits/auth/links'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { PageOperationArgs } from '@/app/ServerPage'

export function registerPage(config: AuthPagesConfig) {
    const links = authLinks(config)
    return serverPage({
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams, session }: PageOperationArgs) => {
            const callbackUrl = QueryParams.callbackUrl.decode(searchParams) ?? links.afterLogin()
            if (!session.user) notFound()
            const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
            if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
            if (!updatedUser.emailVerified) {
                await siteRedirect(links.registerEmail({ callbackUrl }), { servedOn: 'auth-domain' })
            }
            return { updatedUser, callbackUrl }
        },
        metadata: () => ({ title: texts.completeRegistration }),
        render: ({ data }) => (
            <RegistrationForm config={config} userData={data.updatedUser} callbackUrl={data.callbackUrl} />
        ),
    })
}
