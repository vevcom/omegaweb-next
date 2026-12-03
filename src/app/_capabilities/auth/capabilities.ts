import {
    adminLinkFeideAccountAction,
    linkFeideAccountAction,
    resetPasswordAction,
    sendLinkFeideAccountEmailAction,
    sendResetPasswordEmailAction,
    verifyEmailAction,
} from './actions'
import { authContract } from '@/services/auth/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const authCapabilities = defineCapabilities(authContract, {
    accountFlows: {
        resetPassword: resetPasswordAction,
        sendResetPasswordEmail: sendResetPasswordEmailAction,
        verifyEmail: verifyEmailAction,
    },
    sendLinkFeideAccountEmail: sendLinkFeideAccountEmailAction,
    linkFeideAccount: linkFeideAccountAction,
    adminLinkFeideAccount: adminLinkFeideAccountAction,
})
