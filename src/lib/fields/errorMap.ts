import { issueMessage } from './issueMessage'
import { texts } from './texts'
import { z } from 'zod'
import type { LanguageText } from '@/lib/languages'

/**
 * What a user reads of a required, a too short or a too long field and of an invalid email where the schema gives
 * no text of its own.
 *
 * It is given to the parse, whose map zod asks last, also of what a `required_error` or an `errorMap` of the
 * schema has answered. So it answers only where the text is still zod's own.
 */
export const errorMap: z.ZodErrorMap = (issue, context) => {
    const text = textOf(issue, context.data)
    const isZodsOwn = context.defaultError === z.defaultErrorMap(issue, context).message
    return { message: text && isZodsOwn ? issueMessage(text) : context.defaultError }
}

function textOf(issue: z.ZodIssueOptionalMessage, data: unknown): LanguageText | undefined {
    // An emptied field of a form, such as one for a number, writes null.
    if (issue.code === 'invalid_type' && ['undefined', 'null'].includes(issue.received)) return texts.required
    if (issue.code === 'too_small' && issue.type === 'string' && (issue.minimum === 1 || data === '')) return texts.required
    if (issue.code === 'invalid_string' && data === '') return texts.required
    if (issue.code === 'invalid_string' && issue.validation === 'email') return texts.invalidEmail
    if (issue.code === 'too_small' && issue.type === 'string') return texts.tooShort(issue.minimum)
    if (issue.code === 'too_big' && issue.type === 'string') return texts.tooLong(issue.maximum)
    return undefined
}
