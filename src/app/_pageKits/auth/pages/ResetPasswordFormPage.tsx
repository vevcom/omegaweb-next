import { ResetPasswordForm } from '@/pageKits/auth/components/userAccountFlowComponents'
import { authRoutes } from '@/pageKits/auth/routes'
import { authServerCapabilities } from '@/capabilities/auth/serverCapabilities'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

export function resetPasswordFormPage(config: AuthPagesConfig) {
    return serverPage({
        route: authRoutes(config).resetPasswordForm,
        servedOn: 'auth-domain',
        allowUnregistered: true,
        operation: async ({ searchParams: { token } }) => {
            if (!token) return { token: null, valid: false, email: null }
            const verified = await withFallback(
                authServerCapabilities.accountFlows.verifyResetPasswordToken({ params: { token } }),
                null,
            )
            return { token, valid: verified !== null, email: verified?.email ?? null }
        },
        metadata: () => ({ title: 'Nullstill passord' }),
        render: ({ data }) => {
            if (!data.token) {
                return <>
                    <h1>Ops</h1>
                    <p>Lenken er ufullstendig. Be om en ny lenke for å nullstille passordet.</p>
                </>
            }
            if (!data.valid) {
                return <>
                    <h1>Ops</h1>
                    <p>Lenken er ugyldig eller utløpt. Be om en ny lenke for å nullstille passordet.</p>
                </>
            }
            return <ResetPasswordForm config={config} token={data.token} email={data.email} />
        },
    })
}
