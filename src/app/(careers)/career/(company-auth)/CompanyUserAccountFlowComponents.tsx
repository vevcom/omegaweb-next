'use client'
import { signInAsCompanyUser } from '@/app/(careers)/career/(company-auth)/companyLogin'
import CompanyUserEmailVerified from '@/app/(careers)/career/(company-auth)/CompanyUserEmailVerified'
import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { careerLinks } from '@/app/(careers)/links'
import { companyUserAuthClientCapabilities } from '@/capabilities/careers/companies/users/auth/clientCapabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

const companyUserAccountFlowComponents = implementAccountFlowComponents({
    site: () => 'CAREERS',
    resetPasswordForm: { title: 'Velg passord', submitText: 'Lagre passord og logg inn' },
    afterPasswordChosen: {
        signIn: async (email, password) => await signInAsCompanyUser(email, password) === null,
        signedIn: careerLinks.frontpage(),
        // Signing in can only fail for a reason the login page explains better, such as someone
        // else being signed in on this browser.
        signInFailed: careerLinks.companyLogin(),
    },
    EmailVerified: CompanyUserEmailVerified,
})

export function SendResetPasswordEmailForm() {
    return <companyUserAccountFlowComponents.SendResetPasswordEmailForm
        capabilities={ClientCapabilities.under(companyUserAuthClientCapabilities, 'accountFlows')}
        mount={{}}
    />
}

export function ResetPasswordForm({ token, email }: { token: string, email: string | null }) {
    return <companyUserAccountFlowComponents.ResetPasswordForm
        capabilities={ClientCapabilities.under(companyUserAuthClientCapabilities, 'accountFlows')}
        mount={{}}
        token={token}
        email={email}
    />
}

export function VerifyEmail({ token }: { token: string }) {
    return <companyUserAccountFlowComponents.VerifyEmail
        capabilities={ClientCapabilities.under(companyUserAuthClientCapabilities, 'accountFlows')}
        mount={{}}
        token={token}
    />
}
