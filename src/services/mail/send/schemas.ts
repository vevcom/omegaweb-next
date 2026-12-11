import { isOwnMailAddress, validMailAddressDomains } from '@/services/mail/domains'
import { z } from 'zod'
import type Mail from 'nodemailer/lib/mailer'
import type React from 'react'

export const sendMailDataFieldSchemas = z.object({
    from: z.string().email('Ikke en gyldig e-post').refine(
        isOwnMailAddress,
        () => ({ message: `Avsenderen må være en adresse på ${validMailAddressDomains().join(' eller ')}` })
    ),
    to: z.string().email('Ikke en gyldig e-post'),
    subject: z.string().min(2, 'Minimum 2 tegn').max(100, 'Maksimum 100 tegn'),
    text: z.string().min(2, 'Minimum 2 tegn'),
    body: z.custom<React.JSX.Element | string>(),
})

export const bulkMailsSchema = z.custom<Mail.Options>().array()

/** What the notification dispatchers check each mail against before sending it through sendBulkMail. */
export const notificationMailSchema = sendMailDataFieldSchemas.pick({
    from: true,
    to: true,
    subject: true,
    text: true,
})
