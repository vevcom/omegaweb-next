import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const valueNotPositive = issueMessage(texts.valueNotPositive)

export const dotDataFieldSchemas = z.object({
    value: Zpn.requiredNumber(
        z.number({ required_error: valueNotPositive })
            .int()
            .min(1, valueNotPositive)
            .max(100, issueMessage(texts.valueTooHigh)),
        valueNotPositive,
    ),
    reason: z.string().max(200, 'Begrunnelse kan ha maks 200 tegn').trim(),
    userId: z.number().int(),
})

export const dotParamsFieldSchemas = z.object({
    id: z.number(),
    accuserId: z.number(),
    userId: z.number(),
    onlyActive: z.boolean().default(false),
})

export const dotInternalDataFieldSchemas = dotDataFieldSchemas.extend({
    value: z.number().int().min(1, valueNotPositive).max(100, issueMessage(texts.valueTooHigh)),
    userIds: z.number().array().refine(userIds => userIds.length > 0, 'Velg minst én bruker'),
    // What a dot is given in the name of, appended to its reason, such as the event someone did not show up to.
    reasonContext: z.string().nullable(),
})
