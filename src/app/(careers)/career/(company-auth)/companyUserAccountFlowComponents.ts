'use client'
import { careerSignInUrl, signInAsCompanyUser } from '@/app/(careers)/career/(company-auth)/companyLogin'
import CompanyUserEmailVerified from '@/app/(careers)/career/(company-auth)/CompanyUserEmailVerified'
import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { careerLinks } from '@/app/(careers)/links'
import { companyUserAuthClientCapabilities } from '@/capabilities/careers/companies/users/auth/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

const companyUserAccountFlowComponents = implementAccountFlowComponents({
    capabilities: ClientCapabilities.under(companyUserAuthClientCapabilities, 'accountFlows'),
    site: () => 'CAREERS',
    resetPasswordForm: { title: 'Velg passord', submitText: 'Lagre passord og logg inn' },
    afterPasswordChosen: {
        signIn: async (email, password) => await signInAsCompanyUser(email, password) === null,
        signedIn: () => careerSignInUrl(careerLinks.frontpage()),
        // Signing in can only fail for a reason the login page explains better, such as someone
        // else being signed in on this browser.
        signInFailed: careerLinks.companyLogin(),
    },
    EmailVerified: CompanyUserEmailVerified,
})

export const SendResetPasswordEmailForm = companyUserAccountFlowComponents.SendResetPasswordEmailForm
export const ResetPasswordForm = companyUserAccountFlowComponents.ResetPasswordForm
export const VerifyEmail = companyUserAccountFlowComponents.VerifyEmail
