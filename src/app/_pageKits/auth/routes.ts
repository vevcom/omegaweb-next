import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { AuthPagesConfig } from './config'
import type { SiteName } from '@/lib/sites/site'

/** The sign in and sign up flow, at the top of a site. */
export function authRoutes<const OnSite extends SiteName>({ site, mountPath }: AuthPagesConfig & { site: OnSite }) {
    return routes({ site, mount: mountPath }, {
        loginForm: page('login', {}, {
            query: {
                callbackUrl: QueryParams.callbackUrl,
                destination: QueryParams.destination,
                error: QueryParams.signInError,
            },
        }),
        logout: page('logout'),
        register: page('register', {}, { query: { callbackUrl: QueryParams.callbackUrl } }),
        registerEmail: page('register-email', {}, { query: { callbackUrl: QueryParams.callbackUrl } }),
        sendResetPasswordEmail: page('send-reset-password-email'),
        verifyEmail: page('verify-email', {}, { query: { token: QueryParams.token } }),
        resetPasswordForm: page('reset-password-form', {}, { query: { token: QueryParams.token } }),
        linkOwUser: page('link-ow-user', {}, { query: { token: QueryParams.token } }),
    })
}
