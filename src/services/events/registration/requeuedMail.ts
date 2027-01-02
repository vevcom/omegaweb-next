import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { escapeHtml } from '@/lib/html/escapeHtml'
import { z } from 'zod'

export const requeuedMail = implementSystemMail({
    about: z.object({
        registrationId: z.number(),
        email: z.string(),
        eventName: z.string(),
    }),
    compose: ({ email, eventName }) => ({
        to: email,
        subject: 'Du er flyttet til ventelisten ved Omegas nettsider',
        body: `Du er flyttet bakerst på ventelisten til ${escapeHtml(eventName)} `
            + 'fordi plassen ikke ble betalt innen fristen.',
    }),
    logLine: ({ registrationId, eventName }) => (
        `Could not mail registration ${registrationId} about being moved to the waiting list of ${eventName}`
    ),
})
