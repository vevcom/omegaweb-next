import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { EmailChangedTemplate } from '@/lib/email/templates/emailChanged'
import { z } from 'zod'
import type { UserBasicWithEmail } from './types'

export const emailChangedMail = implementSystemMail({
    about: z.object({
        user: z.custom<UserBasicWithEmail>(),
        oldEmail: z.string(),
    }),
    compose: ({ user, oldEmail }) => ({
        to: oldEmail,
        subject: 'E-posten din er endret',
        body: <EmailChangedTemplate user={user} newEmail={user.email} />,
    }),
    logLine: ({ user }) => `Failed to tell the old email of user '${user.username}' about the change`,
})
