import { eventDotRules } from '@/services/events/dotRules'
import { z } from 'zod'

export const eventDeregistrationDataFieldSchemas = z.object({
    reason: z.string().trim().max(200, 'Grunnen kan ha maks 200 tegn'),
    /** Given for the deregistration, 0 for none. It never costs more than not showing up may. */
    dots: z.number({ required_error: 'Velg hvor mange prikker avmeldingen gir.' })
        .int()
        .min(0)
        .max(eventDotRules.mostAtOnce, `En avmelding kan gi høyst ${eventDotRules.mostAtOnce} prikker.`),
})

export const eventDeregistrationParamsFieldSchemas = z.object({
    registrationId: z.number(),
    eventId: z.number(),
    requestId: z.number(),
    decidedById: z.number(),
    /** What the user was told asking is likely to cost, so that nothing else is stored as suggested. */
    toldDots: z.number({ required_error: 'Last siden på nytt før du ber om å bli meldt av.' }),
})
