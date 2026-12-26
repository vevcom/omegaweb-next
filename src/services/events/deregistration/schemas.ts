import { eventDotRules } from '@/services/events/dotRules'
import { z } from 'zod'

const messageMaxLength = 2000
const visibleCharacter = new RegExp('[^\\s\\p{C}\\p{Default_Ignorable_Code_Point}\\u2800]', 'u')

export const eventDeregistrationDataFieldSchemas = z.object({
    reason: z.string().trim().max(200, 'Grunnen kan ha maks 200 tegn'),
    /** Given for the deregistration, 0 for none. It never costs more than not showing up may. */
    dots: z.number({ required_error: 'Velg hvor mange prikker avmeldingen gir.' })
        .int()
        .min(0)
        .max(eventDotRules.mostAtOnce, `En avmelding kan gi høyst ${eventDotRules.mostAtOnce} prikker.`),
    /** What the user is mailed of the answer: the standard text when left out, and nothing when null. */
    message: z.object({
        text: z.string()
            .trim()
            .regex(visibleCharacter, 'Skriv hva som skal stå i e-posten, eller velg å ikke sende den.')
            .max(messageMaxLength, `E-posten kan ha maks ${messageMaxLength} tegn.`),
    }).nullish(),
})

export const eventDeregistrationParamsFieldSchemas = z.object({
    registrationId: z.number(),
    eventId: z.number(),
    requestId: z.number(),
    decidedById: z.number(),
    /** What the user was told asking is likely to cost, so that nothing else is stored as suggested. */
    toldDots: z.number({ required_error: 'Last siden på nytt før du ber om å bli meldt av.' }),
})
