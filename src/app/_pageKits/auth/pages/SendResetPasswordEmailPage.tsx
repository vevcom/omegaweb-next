import { SendResetPasswordEmailForm } from '@/pageKits/auth/components/userAccountFlowComponents'
import { authPageKit } from '@/pageKits/auth/kit'

export const sendResetPasswordEmailPage = authPageKit.page({
    route: 'sendResetPasswordEmail',
    servedOn: 'auth-domain',
    allowUnregistered: true,
    operation: () => ({}),
    metadata: () => ({ title: 'Glemt passord' }),
    render: ({ mount, config }) => <SendResetPasswordEmailForm pages={{ mount, config }} />,
})
