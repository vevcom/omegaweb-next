import EmailRegistrationForm from '@/pageKits/auth/components/EmailRegistrationForm'
import { texts } from '@/pageKits/auth/texts'
import { authLinks } from '@/pageKits/auth/links'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { notFound } from 'next/navigation'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { PageOperationArgs } from '@/app/ServerPage'

export function registerEmailPage(config: AuthPagesConfig) {
    const links = authLinks(config)
    return serverPage({
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams, session }: PageOperationArgs) => {
            const callbackUrl = QueryParams.callbackUrl.decode(searchParams) ?? links.afterLogin()
            if (!session.user) notFound()

            const updatedUser = await userServerCapabilities.read({ params: { id: session.user.id } })
            if (updatedUser.acceptedTerms) await siteRedirect(callbackUrl)
            if (updatedUser.emailVerified) {
                await siteRedirect(links.register({ callbackUrl }), { servedOn: 'auth-domain' })
            }

            const feideLoginMatch = await authServerCapabilities.readFeideLoginMatch({
                params: { userId: session.user.id },
            })
            return { updatedUser, feideLoginMatch, callbackUrl }
        },
        metadata: () => ({ title: texts.registration }),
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
