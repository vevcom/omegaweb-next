import '@ow-server-only'
import { emailValidationExpiration } from './constants'
import { generateVerifyEmailJWT } from './verifyEmailToken'
import { VerifyEmailTemplate } from '@/lib/email/templates/verifyEmail'
import { sendMailOperations } from '@/services/mail/send/operations'
import { userEmailSchema } from '@/services/users/schemas'
import { DomainContext } from '@/lib/sites/context'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import type { Site } from '@/lib/sites/site'
import type { UserBasic } from '@/services/users/types'

export async function sendVerifyEmail(user: UserBasic, email: string, site: Site) {
    const parse = userEmailSchema.parse({ email })

    const jwt = generateVerifyEmailJWT(user.id, parse.email, emailValidationExpiration)

    const link = DomainContext.authDomainUrl(authPageKit.routes(authPagesOf(site)).verifyEmail.query({ token: jwt }).href)

    await sendMailOperations.sendSystemMail.internalCall({
        data: {
            to: parse.email,
            subject: 'Bekreft e-post',
            body: <VerifyEmailTemplate user={user} link={link} />,
        },
    })
}
