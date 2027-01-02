import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { LinkFeideAccountTemplate } from '@/lib/email/templates/linkFeideAccount'
import { generateJWT } from '@/jwt/jwt'
import { DomainContext } from '@/lib/sites/context'
import { authPageKit } from '@/pageKits/auth/kit'
import { authPagesOf } from '@/pageKits/auth/authPagesOf'
import { z } from 'zod'
import type { FeideIdentity } from './types'
import type { Site } from '@/lib/sites/site'
import type { UserBasicWithEmail } from '@/services/users/types'

/**
 * Asks a migrated, unclaimed user to confirm moving a fresh Feide login onto them. The token of the link names the
 * target user, the user holding the Feide account and the Feide identity itself, so what the recipient is shown and
 * what the link moves can not differ.
 */
export const linkFeideAccountMail = implementSystemMail({
    about: z.object({
        targetUser: z.custom<UserBasicWithEmail>(),
        feideIdentity: z.custom<FeideIdentity>(),
        site: z.custom<Site>(),
    }),
    compose: ({ targetUser, feideIdentity, site }) => {
        const token = generateJWT('linkfeideaccount', {
            sub: targetUser.id,
            feideUserId: feideIdentity.userId,
            feideAccountId: feideIdentity.feideAccountId,
            feideName: feideIdentity.name,
            feideEmail: feideIdentity.email,
        }, 60 * 60)
        const { linkOwUser } = authPageKit.routes(authPagesOf(site))

        return {
            to: targetUser.email,
            subject: 'Koble Feide-innlogging til gammel bruker',
            body: <LinkFeideAccountTemplate
                user={targetUser}
                feideIdentity={feideIdentity}
                link={DomainContext.authDomainUrl(linkOwUser.query({ token }).href)}
            />,
        }
    },
    logLine: ({ targetUser }) => `Failed to send link feide account mail to user '${targetUser.username}'`,
})
