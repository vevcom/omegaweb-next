import { Zpn } from '@/lib/fields/zpn'
import { eventNameMaxLength } from '@/services/events/constants'
import { DotEventReason } from '@/prisma-generated-pn-types'
import { z } from 'zod'

const valueNotPositive = 'Verdi må være et positivt heltall'

const givenReasonMaxLength = 200
/** The reason of a dot given for an event is stored with the event's name in parentheses after it. */
const storedReasonMaxLength = givenReasonMaxLength + ' ()'.length + eventNameMaxLength

export const dotDataFieldSchemas = z.object({
    value: Zpn.requiredNumber(
        z.number({ required_error: valueNotPositive })
            .int()
            .min(1, valueNotPositive)
            .max(100, 'Verdi kan ikke være større enn 100'),
        valueNotPositive,
    ),
    reason: reasonOfAtMost(givenReasonMaxLength),
    storedReason: reasonOfAtMost(storedReasonMaxLength),
    userId: z.number().int(),
})

export const dotParamsFieldSchemas = z.object({
    id: z.number(),
    accuserId: z.number(),
    userId: z.number(),
    onlyActive: z.boolean().default(false),
})

export const dotInternalDataFieldSchemas = dotDataFieldSchemas.extend({
    value: z.number().int().min(1, valueNotPositive).max(100, 'Verdi kan ikke være større enn 100'),
    userIds: z.number().array().refine(userIds => userIds.length > 0, 'Velg minst én bruker'),
    /**
     * The event a dot is given for and why, with the event's name, which is appended to the dot's reason. The
     * reason is null when a page of the release before gave the dot.
     */
    event: z.object({
        id: z.number().int(),
        name: z.string(),
        reason: z.nativeEnum(DotEventReason).nullable(),
    }),
})

function reasonOfAtMost(maxLength: number) {
    return z.string().max(maxLength, `Begrunnelse kan ha maks ${maxLength} tegn`).trim()
}
