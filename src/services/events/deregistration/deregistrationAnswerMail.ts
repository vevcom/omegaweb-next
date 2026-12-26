import '@ow-server-only'
import { implementSystemMail } from '@/services/mail/send/implement'
import { escapeHtml } from '@/lib/html/escapeHtml'
import { displayDots } from '@/services/dots/display'
import { z } from 'zod'

/** What the answered registration was, as it stood before the answer. */
const answeredSchema = z.object({
    id: z.number(),
    email: z.string(),
    eventName: z.string(),
    /** The variant, when the event has several. */
    variantName: z.string().nullable(),
    paid: z.boolean(),
    manuallyPaid: z.boolean(),
})

const answerSchema = z.discriminatedUnion('state', [
    z.object({ state: z.literal('APPROVED'), dots: z.number() }),
    z.object({ state: z.literal('DENIED') }),
])

/**
 * Tells the one who asked to be deregistered what the administrators answered. It concerns them
 * alone, so it does not go in a notification channel, which they may have turned off. Send it only
 * once the answer is saved, which stands whether or not the mail is sent.
 */
export const deregistrationAnswerMail = implementSystemMail({
    about: z.object({
        request: answeredSchema,
        answer: answerSchema,
    }),
    compose: ({ request, answer }) => {
        const place = escapeHtml(request.variantName ? `${request.eventName}, ${request.variantName}` : request.eventName)
        return answer.state === 'APPROVED' ? {
            to: request.email,
            subject: 'Du er meldt av arrangementet',
            body: [
                `Arrangørene har godtatt at du meldes av ${place}.`,
                `Du får ${displayDots(answer.dots)} for avmeldingen.`,
                request.paid && 'Det du betalte, er tilbake på kontoen din på nettsiden.',
                request.manuallyPaid && 'Det du har betalt utenom nettsiden, må arrangørene betale tilbake selv.',
            ].filter(Boolean).join(' '),
        } : {
            to: request.email,
            subject: 'Du er fortsatt påmeldt arrangementet',
            body: `Arrangørene har avslått at du meldes av ${place}. Du har fortsatt plassen din.`,
        }
    },
    logLine: ({ request }) => `Could not mail the answer to deregistration request ${request.id}`,
})
