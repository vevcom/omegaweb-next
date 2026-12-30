import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { resetPasswordExpiration } from '@/services/accountFlows/constants'
import { generateResetPasswordJWT } from '@/services/accountFlows/tokens'
import { ResetPasswordTemplate } from '@/lib/email/templates/resetPassword'
import { DomainContext } from '@/lib/sites/context'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { z } from 'zod'
import type { Site } from '@/lib/sites/site'
import type { UserBasicWithEmail } from '@/services/users/types'

export const resetPasswordMail = implementSystemMail({
    about: z.object({
        user: z.custom<UserBasicWithEmail>(),
        site: z.custom<Site>(),
    }),
    compose: ({ user, site }) => {
        const token = generateResetPasswordJWT('resetpassword', user.id, user.email, resetPasswordExpiration)
        const { resetPasswordForm } = authPageKit.routes(authPagesOf(site))

        return {
            to: user.email,
            subject: 'Glemt passord',
            body: <ResetPasswordTemplate
                user={user}
                link={DomainContext.authDomainUrl(resetPasswordForm.query({ token }).href)}
            />,
        }
    },
})
