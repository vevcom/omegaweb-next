import ConfirmLinkOwUserForm from '@/pageKits/auth/components/ConfirmLinkOwUserForm'
import LinkOwUserForm from '@/pageKits/auth/components/LinkOwUserForm'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import { authPageKit } from '@/pageKits/auth/kit'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { withFallback } from '@/app/ServerPage'
import { notFound } from 'next/navigation'

export const linkOwUserPage = authPageKit.page({
    route: 'linkOwUser',
    servedOn: 'auth-domain',
    // A Feide login whose email matched no imported user gets a fresh user, and claims the old one
    // here - before registering, so the registration must not stand in the way.
    allowUnregistered: true,
    operation: async ({ searchParams: { token }, session }) => {
        // With a token the visitor came from the confirmation mail. The token alone authorizes
        // the linking, so no session is required - the mail may well be opened in another browser
        // than the one that logged in with Feide. An invalid or expired token is not an error page
        // but a message with a way forward.
        if (token) {
            const linkRequest = await withFallback(
                authServerCapabilities.verifyLinkFeideAccountToken({ params: { token } }),
                null,
            )
            return { token, linkRequest }
        }

        if (!session.user) notFound()
        return { token: null, userId: session.user.id }
    },
    metadata: () => ({ title: 'Koble til gammel bruker' }),
    render: ({ data, mount, config }) => {
        if (data.token === null) return <LinkOwUserForm site={mount.site} userId={data.userId} />

        if (!data.linkRequest) {
            return <>
                <h1>Ops</h1>
                <p>Lenken er ugyldig eller utløpt. Be om en ny kobling for å prøve igjen.</p>
            </>
        }

        return (
            <ConfirmLinkOwUserForm
                token={data.token}
                loginPath={signInHref({ mount, config })}
                linkRequest={data.linkRequest}
            />
        )
    },
})
