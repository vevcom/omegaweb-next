import { z } from 'zod'

export const requiredMessage = 'Må fylles ut'
const invalidMessage = 'Ugyldig verdi'

/**
 * What a user reads of an issue the schema gives no text of its own. A schema says itself only what
 * says more than this.
 *
 * It is given to the parse, whose map zod asks last, also of what a `required_error` or an
 * `errorMap` of the schema has answered. So it answers only where the text is still zod's own.
 */
export const norwegianErrorMap: z.ZodErrorMap = (issue, context) => ({
    message: context.defaultError === z.defaultErrorMap(issue, context).message
        ? norwegianMessage(issue)
        : context.defaultError,
})

function norwegianMessage(issue: z.ZodIssueOptionalMessage): string {
    switch (issue.code) {
        case z.ZodIssueCode.invalid_type: return typeMessage(issue)
        case z.ZodIssueCode.too_small: return tooSmallMessage(issue)
        case z.ZodIssueCode.too_big: return tooBigMessage(issue)
        case z.ZodIssueCode.invalid_string: return stringMessage(issue)
        case z.ZodIssueCode.invalid_enum_value: return 'Ugyldig valg'
        case z.ZodIssueCode.invalid_date: return 'Ugyldig dato'
        default: return invalidMessage
    }
}

function typeMessage({ expected, received }: z.ZodInvalidTypeIssue): string {
    // An emptied field of a form, such as one for a number, writes null.
    if (received === 'undefined' || received === 'null') return requiredMessage
    if (expected === 'integer') return 'Må være et heltall'
    if (expected === 'number') return 'Må være et tall'
    if (expected === 'date') return 'Ugyldig dato'
    return invalidMessage
}

function tooSmallMessage({ type, minimum, inclusive }: z.ZodTooSmallIssue): string {
    if (type === 'string') return minimum === 1 ? requiredMessage : `Må være minst ${minimum} tegn`
    if (type === 'number' && !inclusive) return `Må være større enn ${minimum}`
    if (type === 'number') return minimum === 0 ? 'Kan ikke være negativt' : `Må være minst ${minimum}`
    if (type === 'array') return `Velg minst ${minimum}`
    return invalidMessage
}

function tooBigMessage({ type, maximum, inclusive }: z.ZodTooBigIssue): string {
    if (type === 'string') return `Kan være høyst ${maximum} tegn`
    if (type === 'number') return inclusive ? `Kan ikke være større enn ${maximum}` : `Må være mindre enn ${maximum}`
    if (type === 'array') return `Velg maks ${maximum}`
    return invalidMessage
}

function stringMessage({ validation }: z.ZodInvalidStringIssue): string {
    if (validation === 'email') return 'Ugyldig e-postadresse'
    if (validation === 'url') return 'Må være en full URL'
    return invalidMessage
}
