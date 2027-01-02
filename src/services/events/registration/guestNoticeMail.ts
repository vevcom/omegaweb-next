import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { z } from 'zod'

export const guestNoticeMail = implementSystemMail({
    about: z.object({
        email: z.string(),
        title: z.string(),
        mailBody: z.string(),
    }),
    compose: ({ email, title, mailBody }) => ({
        to: email,
        subject: title,
        body: mailBody,
    }),
})
