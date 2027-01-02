import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { CompanyUserEmailChangedTemplate } from '@/lib/email/templates/companyUserEmail'
import { z } from 'zod'

export const companyUserEmailChangedMail = implementSystemMail({
    about: z.object({
        companyUser: z.object({ id: z.number(), firstname: z.string(), email: z.string() }),
        oldEmail: z.string(),
    }),
    compose: ({ companyUser, oldEmail }) => ({
        to: oldEmail,
        subject: 'E-posten din hos Contactor er endret',
        body: <CompanyUserEmailChangedTemplate firstname={companyUser.firstname} newEmail={companyUser.email} />,
    }),
    logLine: ({ companyUser }) => `Failed to tell the old email of company user ${companyUser.id} about the change`,
})
