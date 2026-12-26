import '@ow-server-only'
import { escapeHtml } from '@/lib/html/escapeHtml'
import logger from '@/lib/logger'
import { displayDots } from '@/services/dots/display'
import { sendMailOperations } from '@/services/mail/send/operations'

/** What the answered registration was, as it stood before the answer. */
type Answered = {
    id: number,
    email: string,
    eventName: string,
    /** The variant, when the event has several. */
    variantName: string | null,
    paid: boolean,
    manuallyPaid: boolean,
}

type Answer = { state: 'APPROVED', dots: number } | { state: 'DENIED' }

/**
 * Mails the one who asked to be deregistered what the administrators answered. It concerns them
 * alone, so it does not go in a notification channel, which they may have turned off. Call it only
 * once the answer is saved: a mail that fails is logged, and the answer stands.
 */
export async function tellAnswer(request: Answered, answer: Answer) {
    const place = escapeHtml(request.variantName ? `${request.eventName}, ${request.variantName}` : request.eventName)
    try {
        await sendMailOperations.sendSystemMail.internalCall({
            data: answer.state === 'APPROVED' ? {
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
            },
        })
    } catch (error) {
        logger.error(`Could not mail the answer to deregistration request ${request.id}`, { error })
    }
}
