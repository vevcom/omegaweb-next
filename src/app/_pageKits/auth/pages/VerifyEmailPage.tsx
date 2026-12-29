import { VerifyEmail } from '@/pageKits/auth/components/userAccountFlowComponents'
import { authRoutes } from '@/pageKits/auth/routes'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function verifyEmailPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).verifyEmail,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        // Only reads the token: opening the link confirms nothing. A mail scanner fetching it ahead of
        // the user would otherwise confirm the address and use up the token before they click.
        operation: ({ searchParams: { token } }) => {
            if (!token) notFound()
            return token
        },
        metadata: () => ({ title: 'Bekreft e-post' }),
        render: ({ data: token }) => <VerifyEmail config={config} token={token} />,
    })
}
