import '@ow-server-only'
import { resetPasswordExpiration } from './constants'
import { sendMailOperations } from '@/services/mail/send/operations'
import { ResetPasswordTemplate } from '@/lib/email/templates/resetPassword'
import { generateResetPasswordJWT } from '@/services/accountFlows/tokens'
import { userOperations } from '@/services/users/operations'
import { DomainContext } from '@/lib/sites/context'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { z } from 'zod'
import type { Site } from '@/lib/sites/site'

// TODO: This function should not be in lib! It is highly coupled to the project.

export async function sendResetPasswordMail(email: string, site: Site) {
    const emailParsed = z.string().email().parse(email)

    const user = await userOperations.readOrNull.internalCall({ params: { email: emailParsed } })
    if (!user) return email

    const jwt = generateResetPasswordJWT('resetpassword', user.id, user.email, resetPasswordExpiration)

    const { resetPasswordForm } = authPageKit.routes(authPagesOf(site))
    const link = DomainContext.authDomainUrl(resetPasswordForm.query({ token: jwt }).href)

    await sendMailOperations.sendSystemMail.internalCall({
        data: {
            to: user.email,
            subject: 'Glemt passord',
            body: <ResetPasswordTemplate user={user} link={link} />,
        },
    })

    return email
}
