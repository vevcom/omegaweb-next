import '@ow-server-only'
import { userEmailSchema } from './schemas'
import { implementSystemMail } from '@/services/mail/send/implement'
import { emailValidationExpiration } from '@/services/accountFlows/constants'
import { generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { VerifyEmailTemplate } from '@/lib/email/templates/verifyEmail'
import { DomainContext } from '@/lib/sites/context'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { z } from 'zod'
import type { Site } from '@/lib/sites/site'
import type { UserBasic } from './types'

export const verifyEmailMail = implementSystemMail({
    about: z.object({
        user: z.custom<UserBasic>(),
        newEmail: z.string(),
        site: z.custom<Site>(),
    }),
    compose: ({ user, newEmail, site }) => {
        const { email } = userEmailSchema.parse({ email: newEmail })
        const token = generateVerifyEmailJWT('verifyemail', user.id, email, emailValidationExpiration)
        const { verifyEmail } = authPageKit.routes(authPagesOf(site))

        return {
            to: email,
            subject: 'Bekreft e-post',
            body: <VerifyEmailTemplate user={user} link={DomainContext.authDomainUrl(verifyEmail.query({ token }).href)} />,
        }
    },
})
