import { authContract } from '@/services/auth/contract'
import { resetPasswordAction, sendResetPasswordEmailAction, verifyEmailAction } from '@/services/auth/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const authCapabilities = defineCapabilities(authContract, {
    accountFlows: {
        resetPassword: resetPasswordAction,
        sendResetPasswordEmail: sendResetPasswordEmailAction,
        verifyEmail: verifyEmailAction,
    },
})
