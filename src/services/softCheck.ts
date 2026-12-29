import { issueMessage, textOfIssue } from '@/lib/fields/issueMessage'
import { z } from 'zod'
import type { LanguageText } from '@/lib/languages'

/** `missing` stands in the way of the operation the check is on. A `warning` is allowed, but rarely what was meant. */
export type SoftLevel = 'missing' | 'warning'

export type SoftIssue = { path: (string | number)[], message: LanguageText, level: SoftLevel }

/**
 * A soft check: a schema over `Input` whose issues are findings and never refuse a value. `reads`
 * names every key of the input, and `check` is given the input and `flag`, which it calls once for
 * each finding, at the path where it is put right. The schema takes whatever is held at each key, so
 * the check runs also on what a form holds that its data schema would refuse.
 */
export function defineSoftCheck<Input extends object>(
    reads: { readonly [Key in keyof Input]-?: true },
    check: (input: Input, flag: Flag<Input>) => void,
): SoftCheck<Input> {
    const schema = z.custom<Input>().superRefine((input, context) => check(input, (level, path, message) => (
        context.addIssue({ code: z.ZodIssueCode.custom, path, message: issueMessage(message), params: { level } })
    )))
    return Object.assign(schema, { reads: Object.keys(reads) })
}

/**
 * What `defineSoftCheck` gives, and nothing else does: a schema over `Input` with the keys it reads.
 * A contract's entry and a form take a soft check only so.
 */
export type SoftCheck<Input> = z.ZodType<Input, z.ZodTypeDef, Input> & { readonly reads: readonly string[] }

/** A soft check of any input, as an entry of a contract holds it. */
export type AnySoftCheck = z.ZodTypeAny & { readonly reads: readonly string[] }

/**
 * What a soft check finds in the input. An issue it did not flag, which no check made by
 * `defineSoftCheck` raises, stands in the way as what is missing, so a check that cannot run never
 * lets its operation through.
 */
export function softIssuesOf(softCheck: AnySoftCheck, input: unknown): SoftIssue[] {
    const parsed = softCheck.safeParse(input)
    if (parsed.success) return []
    return parsed.error.issues.map(issue => {
        const level: unknown = issue.code === z.ZodIssueCode.custom ? issue.params?.level : undefined
        return { path: issue.path, message: textOfIssue(issue.message), level: isSoftLevel(level) ? level : 'missing' }
    })
}

/** The messages of what a soft check finds in the input that stands in the way of its operation. */
export function missingOf(softCheck: AnySoftCheck, input: unknown) {
    return softIssuesOf(softCheck, input).filter(issue => issue.level === 'missing').map(issue => issue.message)
}

/** A finding's path begins with a key of the input, which for a form's check is the name of one of its fields. */
type Flag<Input> = (level: SoftLevel, path: [keyof Input & string, ...(string | number)[]], message: LanguageText) => void

function isSoftLevel(level: unknown): level is SoftLevel {
    return level === 'missing' || level === 'warning'
}
