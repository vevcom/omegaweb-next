import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const eventTagDataFieldSchemas = z.object({
    name: z.string().trim().min(3, issueMessage(texts.nameTooShort)).max(30, issueMessage(texts.nameTooLong)),
    description: z.string().max(200, issueMessage(texts.descriptionTooLong)).trim(),
    color: Zpn.rgbColor(),
})

export const eventTagParamsFieldSchemas = z.object({
    id: z.number(),
})
