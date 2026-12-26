'use server'
import { authOperations } from '@/services/auth/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const verifyEmailAction = makeAction(authOperations.accountFlows.verifyEmail)
export const resetPasswordAction = makeAction(authOperations.accountFlows.resetPassword)
export const sendResetPasswordEmailAction = makeAction(authOperations.accountFlows.sendResetPasswordEmail)
export const sendLinkFeideAccountEmailAction = makeAction(authOperations.sendLinkFeideAccountEmail)
export const linkFeideAccountAction = makeAction(authOperations.linkFeideAccount)
export const adminLinkFeideAccountAction = makeAction(authOperations.adminLinkFeideAccount)
