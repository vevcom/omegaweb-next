'use server'
import { companyUserAuthOperations } from '@/services/careers/companies/users/auth/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const sendCompanyUserPasswordLinkAction = makeAction(companyUserAuthOperations.sendPasswordLink)
export const sendCompanyUserResetPasswordEmailAction = makeAction(
    companyUserAuthOperations.accountFlows.sendResetPasswordEmail,
)
export const chooseCompanyUserPasswordAction = makeAction(companyUserAuthOperations.accountFlows.resetPassword)
export const registerNewCompanyUserEmailAction = makeAction(companyUserAuthOperations.registerNewEmail)
export const verifyCompanyUserEmailAction = makeAction(companyUserAuthOperations.accountFlows.verifyEmail)
