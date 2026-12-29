import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { z } from 'zod'

export const dotFreezePeriodDataFieldSchemas = z.object({
    start: z.date({ required_error: issueMessage(texts.startRequired) }),
    end: z.date({ required_error: issueMessage(texts.endRequired) }),
    reason: z.string().max(200, issueMessage(texts.reasonTooLong)).trim(),
})

export const dotFreezePeriodParamsFieldSchemas = z.object({
    id: z.number(),
})
