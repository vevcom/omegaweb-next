import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const lockerDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: z.number({ required_error: issueMessage(texts.floorRequired) }).int(),
    id: Zpn.requiredNumber(
        z.number({ required_error: issueMessage(texts.lockerNumberRequired) }).int().nonnegative(),
        issueMessage(texts.lockerNumberRequired),
    ),
})

export const lockerParamsFieldSchemas = z.object({
    id: z.number(),
})
