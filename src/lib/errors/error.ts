import { asErrorMessages, commonErrorSaying } from './oldForm'
import { isWrittenInLanguages, languages } from '@/lib/languages'
import type { ErrorMessage, ErrorMessages } from './oldForm'
import type { WrittenText } from '@/lib/languages'

/** What kind of failure an error is, with the HTTP status it answers with. Which failure it is, its code says. */
export const kinds = {
    DUPLICATE: { httpCode: 409 },
    'NOT FOUND': { httpCode: 404 },
    'BAD PARAMETERS': { httpCode: 400 },
    'BAD DATA': { httpCode: 400 },
    'UNKNOWN ERROR': { httpCode: 500 },
    'JWT EXPIRED': { httpCode: 401 },
    'JWT INVALID': { httpCode: 401 },
    'SERVER ERROR': { httpCode: 500 },
    'INVALID CONFIGURATION': { httpCode: 500 },
    'NOT IMPLEMENTED': { httpCode: 501 },
    'INVALID API KEY': { httpCode: 401 },
    UNAUTHORIZED: { httpCode: 403 },
    UNAUTHENTICATED: { httpCode: 401 },
    'UNPERMITTED CASCADE': { httpCode: 400 },
    DISSALLOWED: { httpCode: 403 },
    'INSUFFICIENT FUNDS': { httpCode: 422 },
    'ACCOUNT FROZEN': { httpCode: 422 },
} as const satisfies Record<string, { httpCode: number }>

export type ErrorKind = keyof typeof kinds

type Plain = string | number | boolean | null | readonly Plain[] | { readonly [key: string]: Plain | undefined }

/** What JSON keeps as it is. It goes to the browser, so what must not is given as the `cause` of what is thrown. */
export type ErrorData = Readonly<Record<string, Plain | undefined>>

/**
 * An error: which one it is, what happened, and what is said of it in each language. It is plain data, made by what
 * `defineErrors` gives, and is what is passed, held, sent and compared. `Smorekopp` is thrown with it.
 */
export type SmorekoppType<Code extends string = string, Data extends ErrorData = ErrorData> = {
    readonly code: Code,
    readonly kind: ErrorKind,
    readonly data: Data,
    readonly text: WrittenText,
}

/** An error of one value of an input, at the path where the value stands. The path is empty for the input as a whole. */
export type Fault = SmorekoppType & { readonly path: readonly (string | number)[] }

type Declared = [error: SmorekoppType, options?: ErrorOptions]

/** An error made where it is thrown, of an area that does not declare its errors yet. */
type OldForm = [kind: ErrorKind, said?: ErrorMessages]

/**
 * What is thrown with an error, since what is thrown must be an `Error` to have a stack trace. `error` is the error
 * itself, and all that is passed on. The `cause` is held and sent to no one, and nothing logs it yet.
 */
export class Smorekopp extends Error {
    readonly error: SmorekoppType
    /** The kind, by its name before errors had codes of their own. A field, so that a log of the whole error has it. */
    readonly errorCode: ErrorKind
    private declare readonly said: ErrorMessage[] | undefined

    constructor(...given: Declared | OldForm) {
        if (isOldForm(given)) {
            const [kind, said] = given
            super(kind)
            this.error = commonErrorSaying(kind, said)
            // Not enumerable, since a log of the whole error has the same texts in `error`.
            Reflect.defineProperty(this, 'said', { value: asErrorMessages(said ?? []) })
        } else {
            const [error, options] = given
            super(logLineOf(error), options)
            this.error = error
        }
        this.errorCode = this.error.kind
        this.name = 'Smorekopp'
    }

    /** What the error says, in the shape the API answers with. What shows an error takes `error`. */
    get errors(): ErrorMessage[] {
        return this.said ?? faultsOf(this.error).map(({ path, text }) => (
            path.length > 0 ? { path: [...path], message: text } : { message: text }
        ))
    }
}

/** The faults an error holds as its data, as that of a failed parse does, or else the error as one that names no value. */
export function faultsOf(error: SmorekoppType): Fault[] {
    const faults: unknown = error.data.faults
    return Array.isArray(faults) && faults.length > 0 && faults.every(isFault) ? faults : [{ ...error, path: [] }]
}

/** The kind and the code, for a log and a stack trace. The data and the text may name a person, so they are left out. */
export function logLineOf({ kind, code }: SmorekoppType): string {
    return `${kind} ${code}`
}

export function isSmorekoppType(value: unknown): value is SmorekoppType {
    return typeof value === 'object' && value !== null
        && 'code' in value && typeof value.code === 'string'
        && 'kind' in value && typeof value.kind === 'string' && Object.hasOwn(kinds, value.kind)
        && 'data' in value && typeof value.data === 'object' && value.data !== null
        && !Array.isArray(value.data)
        && 'text' in value && isWrittenText(value.text)
}

function isWrittenText(value: unknown): value is WrittenText {
    return isWrittenInLanguages(value) && typeof value.nb === 'string'
        && languages.every(language => ['string', 'undefined'].includes(typeof value[language]))
}

function isFault(value: unknown): value is Fault {
    return isSmorekoppType(value) && 'path' in value && Array.isArray(value.path)
        && value.path.every(step => typeof step === 'string' || typeof step === 'number')
}

function isOldForm(given: Declared | OldForm): given is OldForm {
    return typeof given[0] === 'string'
}
