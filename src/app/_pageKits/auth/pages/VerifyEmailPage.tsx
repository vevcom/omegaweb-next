import { VerifyEmail } from '@/pageKits/auth/components/userAccountFlowComponents'
import { authPageKit } from '@/pageKits/auth/kit'
import { notFound } from 'next/navigation'

export const verifyEmailPage = authPageKit.page({
    route: 'verifyEmail',
    servedOn: 'auth-domain',
    allowUnregistered: true,
    // Only reads the token: opening the link confirms nothing. A mail scanner fetching it ahead of
    // the user would otherwise confirm the address and use up the token before they click.
    operation: ({ searchParams: { token } }) => {
        if (!token) notFound()
        return token
    },
    metadata: () => ({ title: 'Bekreft e-post' }),
    render: ({ data: token, mount, config }) => <VerifyEmail pages={{ mount, config }} token={token} />,
})
