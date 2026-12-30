import { page } from '@/lib/routes/page'
import { PageKit } from '@/lib/routes/pageKit'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { AuthPages } from './config'

/** The sign in and sign up flow, at the top of a site. */
export const authPageKit = PageKit(({ mount }: AuthPages) => routes(mount, {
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
}))
