import { ResetPasswordForm } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { companyUserAuthServerCapabilities } from '@/capabilities/careers/companies/users/auth/serverCapabilities'
import { companyPasswordRoutes } from '@/app/(careers)/career/(company-auth)/company-password/routes'
import { careerLinks } from '@/app/(careers)/links'
import SiteLink from '@/components/SiteLink/SiteLink'
import { serverPage, withFallback } from '@/app/ServerPage'

/** Where the link in a company user's mail leads: the form they choose their password in. */
const { page, generateMetadata } = serverPage({
    route: companyPasswordRoutes.page,
    servedOn: 'auth-domain',
    operation: async ({ searchParams: { token } }) => {
        if (!token) return { token: null, valid: false, email: null }
        const verified = await withFallback(
            companyUserAuthServerCapabilities.accountFlows.verifyResetPasswordToken({ params: { token } }),
            null,
        )
        return { token, valid: verified !== null, email: verified?.email ?? null }
    },
    metadata: () => ({ title: 'Velg passord' }),
    render: ({ data }) => {
        if (!data.token || !data.valid) {
            return <>
                <h1>Ops</h1>
                <p>
                    Lenken er ugyldig, utløpt eller allerede brukt. Trykk{' '}
                    <SiteLink href={careerLinks.companyForgotPassword()} servedOn="auth-domain">Glemt passord?</SiteLink>
                    {' '}for å få en ny.
                </p>
            </>
        }
        return <ResetPasswordForm token={data.token} email={data.email} />
    },
})

export default page
export { generateMetadata }
