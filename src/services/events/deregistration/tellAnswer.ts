import '@ow-server-only'
import { answerMailOf } from './answerMail'
import { escapeHtml } from '@/lib/html/escapeHtml'
import logger from '@/lib/logger'
import { sendMailOperations } from '@/services/mail/send/operations'
import type { AnsweredRegistration, DeregistrationAnswer } from './answerMail'
import type { AnswerMessage } from './types'

/**
 * Mails the one who asked to be deregistered what the administrators answered, in the words of
 * `message` where they wrote some, and not at all where it is null. It concerns them
 * alone, so it does not go in a notification channel, which they may have turned off. Call it only
 * once the answer is saved: a mail that fails is logged, and the answer stands.
 */
export async function tellAnswer(
    request: AnsweredRegistration & { id: number, email: string },
    answer: DeregistrationAnswer,
    message: AnswerMessage,
) {
    if (message === null) return
    const { subject, text, facts } = answerMailOf(request, answer)
    try {
        await sendMailOperations.sendSystemMail.internalCall({
            data: {
                to: request.email,
                subject,
                body: message ? htmlOf(`${message.text}\n\n${facts}`) : escapeHtml(text),
            },
        })
    } catch (error) {
        logger.error(`Could not mail the answer to deregistration request ${request.id}`, { error })
    }
}

function htmlOf(text: string) {
    return escapeHtml(text).replace(/\r?\n/g, '<br>')
}
