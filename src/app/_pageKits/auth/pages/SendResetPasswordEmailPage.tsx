import { SendResetPasswordEmailForm } from '@/pageKits/auth/components/userAccountFlowComponents'
import { authRoutes } from '@/pageKits/auth/routes'
import { serverPage } from '@/app/ServerPage'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function sendResetPasswordEmailPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).sendResetPasswordEmail,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: () => ({}),
        metadata: () => ({ title: 'Glemt passord' }),
        render: () => <SendResetPasswordEmailForm config={config} />,
    })
}
