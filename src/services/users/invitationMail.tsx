import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { userInvitationExpiration } from '@/services/accountFlows/constants'
import { generateVerifyEmailJWT } from '@/services/accountFlows/tokens'
import { UserInvitationTemplate } from '@/lib/email/templates/userInvitation'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { z } from 'zod'
import type { UserBasicWithEmail } from './types'

export const invitationMail = implementSystemMail({
    about: z.custom<UserBasicWithEmail>(),
    compose: user => {
        const token = generateVerifyEmailJWT('verifyemail', user.id, user.email, userInvitationExpiration)
        const { verifyEmail } = authPageKit.routes(authPagesOf(Site.OMEGAWEB))

        return {
            to: user.email,
            subject: `Invitasjon til ${DomainContext.mailDomainOf(Site.root)}`,
            body: <UserInvitationTemplate
                user={user}
                link={DomainContext.authDomainUrl(verifyEmail.query({ token }).href)}
            />,
        }
    },
    logLine: user => `Failed to send the invitation to user '${user.username}'`,
})
