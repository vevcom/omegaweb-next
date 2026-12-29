import { SendResetPasswordEmailForm } from '@/pageKits/auth/components/userAccountFlowComponents'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { serverPage } from '@/app/ServerPage'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function sendResetPasswordEmailPage(config: AuthPagesConfig) {
    return serverPage({
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: () => ({}),
        metadata: () => ({ title: flowTexts.forgotPassword }),
        render: () => <SendResetPasswordEmailForm config={config} />,
    })
}
