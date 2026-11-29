import { companyUserAuthContract } from '@/services/careers/companies/users/auth/contract'
import {
    chooseCompanyUserPasswordAction,
    sendCompanyUserResetPasswordEmailAction,
    verifyCompanyUserEmailAction,
} from '@/services/careers/companies/users/auth/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const companyUserAuthCapabilities = defineCapabilities(companyUserAuthContract, {
    accountFlows: {
        resetPassword: chooseCompanyUserPasswordAction,
        sendResetPasswordEmail: sendCompanyUserResetPasswordEmailAction,
        verifyEmail: verifyCompanyUserEmailAction,
    },
})
