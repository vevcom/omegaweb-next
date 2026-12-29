import { ResetPasswordForm } from '@/pageKits/auth/components/userAccountFlowComponents'
import { texts } from '@/pageKits/auth/texts'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { PageOperationArgs } from '@/app/ServerPage'

export function resetPasswordFormPage(config: AuthPagesConfig) {
    return serverPage({
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams }: PageOperationArgs) => {
            const token = QueryParams.token.decode(searchParams)
            if (!token) return { token: null, valid: false, email: null }
            const verified = await withFallback(
                authServerCapabilities.accountFlows.verifyResetPasswordToken({ params: { token } }),
                null,
            )
            return { token, valid: verified !== null, email: verified?.email ?? null }
        },
        metadata: () => ({ title: texts.resetPassword }),
        render: ({ data, pickText }) => {
            if (!data.token) {
                return <>
                    <h1>{pickText(texts.oops)}</h1>
                    <p>{pickText(texts.resetLinkIncomplete)}</p>
                </>
            }
            if (!data.valid) {
                return <>
                    <h1>{pickText(texts.oops)}</h1>
                    <p>{pickText(texts.resetLinkInvalid)}</p>
                </>
            }
            return <ResetPasswordForm config={config} token={data.token} email={data.email} />
        },
    })
}
