'use client'
import UserEmailVerified from './UserEmailVerified'
import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { authClientCapabilities } from '@/capabilities/auth/clientCapabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { authLinks } from '@/pageKits/auth/links'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

const userAccountFlowComponents = implementAccountFlowComponents({
    site: ({ config }: { config: AuthPagesConfig }) => config.site,
    resetPasswordForm: { title: 'Nullstill passord', submitText: 'Endre passord' },
    afterPasswordChosen: { navigate: ({ config }) => authLinks(config).login() },
    EmailVerified: UserEmailVerified,
})

export function SendResetPasswordEmailForm({ config }: { config: AuthPagesConfig }) {
    return <userAccountFlowComponents.SendResetPasswordEmailForm
        capabilities={ClientCapabilities.under(authClientCapabilities, 'accountFlows')}
        mount={{ config }}
    />
}

export function ResetPasswordForm({ config, token, email }: {
    config: AuthPagesConfig,
    token: string,
    email: string | null,
}) {
    return <userAccountFlowComponents.ResetPasswordForm
        capabilities={ClientCapabilities.under(authClientCapabilities, 'accountFlows')}
        mount={{ config }}
        token={token}
        email={email}
    />
}

export function VerifyEmail({ config, token }: { config: AuthPagesConfig, token: string }) {
    return <userAccountFlowComponents.VerifyEmail
        capabilities={ClientCapabilities.under(authClientCapabilities, 'accountFlows')}
        mount={{ config }}
        token={token}
    />
}
