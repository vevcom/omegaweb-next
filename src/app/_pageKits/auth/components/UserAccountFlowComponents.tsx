'use client'
import UserEmailVerified from './UserEmailVerified'
import {
    implementAccountFlowComponents,
    implementAccountFlowSubmitters,
} from '@/components/AccountFlows/AccountFlowComponents'
import { Form } from '@/components/Form/Declared/Form'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { authLinks } from '@/pageKits/auth/links'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

const userAccountFlowComponents = implementAccountFlowComponents({
    site: ({ config }: { config: AuthPagesConfig }) => config.site,
    resetPasswordForm: { title: 'Nullstill passord', submitText: 'Endre passord' },
    afterPasswordChosen: { navigate: ({ config }) => authLinks(config).login() },
    EmailVerified: UserEmailVerified,
})

const submitters = Form.boundSubmitters(implementAccountFlowSubmitters(authCapabilities.accountFlows), {})

export function SendResetPasswordEmailForm({ config }: { config: AuthPagesConfig }) {
    return <userAccountFlowComponents.SendResetPasswordEmailForm submitters={submitters} mount={{ config }} />
}

export function ResetPasswordForm({ config, token, email }: {
    config: AuthPagesConfig,
    token: string,
    email: string | null,
}) {
    return <userAccountFlowComponents.ResetPasswordForm
        submitters={submitters}
        mount={{ config }}
        token={token}
        email={email}
    />
}

export function VerifyEmail({ config, token }: { config: AuthPagesConfig, token: string }) {
    return <userAccountFlowComponents.VerifyEmail submitters={submitters} mount={{ config }} token={token} />
}
