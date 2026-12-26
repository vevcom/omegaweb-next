import { displayDots } from '@/services/dots/display'

/** What the answered registration was, as it stood before the answer. */
export type AnsweredRegistration = {
    eventName: string,
    /** The variant, when the event has several. */
    variantName: string | null,
    /** Paid on the site, which is given back as the request is approved. */
    paid: boolean,
    /** Marked as paid by an administrator, which only they can give back. */
    manuallyPaid: boolean,
}

export type DeregistrationAnswer = { state: 'APPROVED', dots: number } | { state: 'DENIED' }

/**
 * What the one who asked to be deregistered is mailed: `text`, or what the administrator wrote in its
 * place with `facts` below it, so that the mail says what was decided whatever they wrote.
 */
export function answerMailOf(
    { eventName, variantName, paid, manuallyPaid }: AnsweredRegistration,
    answer: DeregistrationAnswer,
) {
    const place = variantName ? `${eventName}, ${variantName}` : eventName
    if (answer.state === 'DENIED') {
        return {
            subject: 'Du er fortsatt påmeldt arrangementet',
            text: `Arrangørene har avslått at du meldes av ${place}. Du har fortsatt plassen din.`,
            facts: `Registrert på nettsiden: Du er fortsatt påmeldt ${place}.`,
        }
    }
    const dots = displayDots(answer.dots)
    return {
        subject: 'Du er meldt av arrangementet',
        text: [
            `Arrangørene har godtatt at du meldes av ${place}.`,
            `Du får ${dots} for avmeldingen.`,
            paid && 'Det du betalte, er tilbake på kontoen din på nettsiden.',
            manuallyPaid && 'Det du har betalt utenom nettsiden, må arrangørene betale tilbake selv.',
        ].filter(Boolean).join(' '),
        facts: `Registrert på nettsiden: Du er meldt av ${place}, og får ${dots}.`,
    }
}
