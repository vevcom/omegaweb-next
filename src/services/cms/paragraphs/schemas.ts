import { paragraphMarkdownLimits } from './constants'
import { costlyMarkdownIssue } from '@/lib/markdown/markdownCost'
import { SpecialCmsParagraph } from '@/prisma-generated-pn/enums'
import { z } from 'zod'

export const cmsParagraphDataFieldSchemas = z.object({
    name: z.string().optional(),
    // Rendered and sanitized by the operation, so nothing is checked here but the limits that lower what that costs.
    markdown: z.string().superRefine((markdown, context) => {
        const issue = costlyMarkdownIssue(markdown, paragraphMarkdownLimits)
        if (issue) context.addIssue({ code: z.ZodIssueCode.custom, message: issue })
    }),
})

export const cmsParagraphParamsFieldSchemas = z.object({
    paragraphId: z.number(),
    special: z.nativeEnum(SpecialCmsParagraph),
})

const paragraphId = cmsParagraphParamsFieldSchemas.pick({
    paragraphId: true,
})

const special = cmsParagraphParamsFieldSchemas.pick({
    special: true,
})

export const cmsParagraphSchemas = {
    data: {
        create: cmsParagraphDataFieldSchemas.pick({
            name: true,
        }),
        update: cmsParagraphDataFieldSchemas.pick({
            name: true,
        }).partial(),
    },
    params: {
        createSpecial: special,
        destroy: paragraphId,
        readSpecial: special,
        update: paragraphId,
        // Takes every special the owning service holds, not one: a paragraph is special if it is any of them.
        isSpecial: z.object({
            paragraphId: cmsParagraphParamsFieldSchemas.shape.paragraphId,
            special: cmsParagraphParamsFieldSchemas.shape.special.array(),
        }),
    },
}
