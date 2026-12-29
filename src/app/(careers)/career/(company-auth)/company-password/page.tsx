import { ResetPasswordForm } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { texts } from '@/app/(careers)/career/(company-auth)/texts'
import { texts as authTexts } from '@/pageKits/auth/texts'
import { companyUserAuthServerCapabilities } from '@/capabilities/careers/companies/users/auth/serverCapabilities'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

/** Where the link in a company user's mail leads: the form they choose their password in. */
const { page, generateMetadata } = serverPage({
    servedOn: 'auth-domain',
    operation: async ({ searchParams }: PageOperationArgs) => {
        const token = QueryParams.token.decode(searchParams)
        if (!token) return { token: null, valid: false, email: null }
        const verified = await withFallback(
            companyUserAuthServerCapabilities.accountFlows.verifyResetPasswordToken({ params: { token } }),
            null,
        )
        return { token, valid: verified !== null, email: verified?.email ?? null }
    },
    metadata: () => ({ title: texts.choosePassword }),
    render: ({ data, pickText }) => {
        if (!data.token || !data.valid) {
            return <>
                <h1>{pickText(authTexts.oops)}</h1>
                <p>{pickText(texts.passwordLinkInvalid)}</p>
            </>
        }
        return <ResetPasswordForm token={data.token} email={data.email} />
    },
})

export default page
export { generateMetadata }
