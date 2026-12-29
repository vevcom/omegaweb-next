'use client'
import UserEmailVerified from './UserEmailVerified'
import { texts } from '@/pageKits/auth/texts'
import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { authClientCapabilities } from '@/capabilities/auth/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { authLinks } from '@/pageKits/auth/links'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

const userAccountFlowComponents = implementAccountFlowComponents({
    capabilities: ClientCapabilities.under(authClientCapabilities, 'accountFlows'),
    site: ({ config }: { config: AuthPagesConfig }) => config.site,
    resetPasswordForm: { title: texts.resetPassword, submitText: texts.changePassword },
    afterPasswordChosen: { navigate: ({ config }) => authLinks(config).login() },
    EmailVerified: UserEmailVerified,
})

export const SendResetPasswordEmailForm = userAccountFlowComponents.SendResetPasswordEmailForm
export const ResetPasswordForm = userAccountFlowComponents.ResetPasswordForm
export const VerifyEmail = userAccountFlowComponents.VerifyEmail
