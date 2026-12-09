import {
    chooseCompanyUserPasswordAction,
    registerNewCompanyUserEmailAction,
    sendCompanyUserPasswordLinkAction,
    sendCompanyUserResetPasswordEmailAction,
    verifyCompanyUserEmailAction,
} from './actions'
import { companyUserAuthContract } from '@/services/careers/companies/users/auth/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const companyUserAuthCapabilities = defineCapabilities(companyUserAuthContract, {
    sendPasswordLink: sendCompanyUserPasswordLinkAction,
    registerNewEmail: registerNewCompanyUserEmailAction,
    accountFlows: {
        resetPassword: chooseCompanyUserPasswordAction,
        sendResetPasswordEmail: sendCompanyUserResetPasswordEmailAction,
        verifyEmail: verifyCompanyUserEmailAction,
    },
})
