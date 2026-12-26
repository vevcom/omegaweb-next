import '@ow-server-only'
import { answerMailOf } from './answerMail'
import { implementSystemMail } from '@/services/mail/send/implement'
import { escapeHtml } from '@/lib/html/escapeHtml'
import { z } from 'zod'
import type { AnsweredRegistration, DeregistrationAnswer } from './answerMail'
import type { AnswerMessage } from './types'

/**
 * Tells the one who asked to be deregistered what the administrators answered, in the words of
 * `message` where they wrote some. It concerns them alone, so it does not go in a notification
 * channel, which they may have turned off. Send it only once the answer is saved, which stands
 * whether or not the mail is sent, and not at all where the administrators chose to send none.
 */
export const deregistrationAnswerMail = implementSystemMail({
    about: z.custom<{
        request: AnsweredRegistration & { id: number, email: string },
        answer: DeregistrationAnswer,
        message: Exclude<AnswerMessage, null>,
    }>(),
    compose: ({ request, answer, message }) => {
        const { subject, text, facts } = answerMailOf(request, answer)
        return {
            to: request.email,
            subject,
            body: message ? htmlOf(`${message.text}\n\n${facts}`) : escapeHtml(text),
        }
    },
    logLine: ({ request }) => `Could not mail the answer to deregistration request ${request.id}`,
})

function htmlOf(text: string) {
    return escapeHtml(text).replace(/\r?\n/g, '<br>')
}
