import { commonErrors } from './commonErrors'
import type { ErrorKind, SmorekoppType } from './error'
import type { LanguageText } from '@/lib/languages'

// The form of the areas that do not declare their errors yet: a kind, and what is said there and then. It goes when
// the last of them does, and is given to nothing new.

export type ErrorMessage = {
    path?: (number | string)[],
    message: LanguageText,
}

/** What an error is given to say, where one text stands for a message that names no field. */
export type ErrorMessages = LanguageText | ErrorMessage[]

/** The common error of a kind with the text given, or with a list as its faults, and as it is where nothing is said. */
export function commonErrorSaying(kind: ErrorKind, said?: ErrorMessages): SmorekoppType {
    const error = commonErrors[kind]()
    if (said === undefined) return error
    if (typeof said === 'string') return { ...error, text: { nb: said } }
    if (!Array.isArray(said)) return { ...error, text: said }
    if (said.length === 0) return error
    return {
        ...error,
        data: { faults: said.map(({ path = [], message }) => ({ ...commonErrorSaying(kind, message), path })) },
    }
}

export function asErrorMessages(said: ErrorMessages): ErrorMessage[] {
    return Array.isArray(said) ? said : [{ message: said }]
}
