'use client'
import UserEmailVerified from './UserEmailVerified'
import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { authClientCapabilities } from '@/capabilities/auth/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

const userAccountFlowComponents = implementAccountFlowComponents({
    capabilities: ClientCapabilities.under(authClientCapabilities, 'accountFlows'),
    site: ({ config }: { config: AuthPagesConfig }) => config.site,
    resetPasswordForm: { title: 'Nullstill passord', submitText: 'Endre passord' },
    afterPasswordChosen: { navigate: ({ config }) => signInHref(config) },
    EmailVerified: UserEmailVerified,
})

export const SendResetPasswordEmailForm = userAccountFlowComponents.SendResetPasswordEmailForm
export const ResetPasswordForm = userAccountFlowComponents.ResetPasswordForm
export const VerifyEmail = userAccountFlowComponents.VerifyEmail
