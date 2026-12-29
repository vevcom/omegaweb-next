import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { z } from 'zod'

export const careerFrontpageHighlightDataFieldSchemas = z.object({
    eventId: z.number().int().nullable(),
    jobAdId: z.number().int().nullable(),
    start: z.date({ required_error: issueMessage(texts.startRequired) }),
    end: z.date({ required_error: issueMessage(texts.endRequired) }),
})

export const careerFrontpageHighlightParamsFieldSchemas = z.object({
    id: z.number(),
})
