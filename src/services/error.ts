import { commonErrors } from '@/lib/errors/commonErrors'
import { kinds, Smorekopp } from '@/lib/errors/error'
import type { ErrorKind, SmorekoppType } from '@/lib/errors/error'
import type { ErrorMessages } from '@/lib/errors/oldForm'
import type { SafeParseError } from 'zod'

export { Smorekopp }
export type { ErrorKind as ErrorCode } from '@/lib/errors/error'
export type { ErrorMessage } from '@/lib/errors/oldForm'

/** Each kind as the tests of the old form know it. */
export const errorCodes = Object.values(commonErrors)
    .map(make => make())
    .map(({ kind, text }) => ({ name: kind, httpCode: kinds[kind].httpCode, defaultMessage: text }))

export type ServiceErrorCode = Exclude<ErrorKind, 'UNAUTHENTICATED' | 'UNAUTHORIZED'>

/**
 * The old form of a service's refusal: a kind, and what is said there and then. Its message is the kind, which the tests
 * of areas in the old form compare, also where the system refuses such an area with a declared error through it.
 */
export class ServiceError extends Smorekopp {
    constructor(...given: [error: SmorekoppType] | [errorCode: ServiceErrorCode, said: ErrorMessages]) {
        super(...given)
        this.message = this.error.kind
    }
}

/**
 * An operation's input failed its schema: BAD PARAMETERS when it was the params, BAD DATA when it
 * was the data a client writes.
 */
export class ParseError<Input> extends Smorekopp {
    public parseError: SafeParseError<Input>
    constructor(parseError: SafeParseError<Input>, source: 'params' | 'data') {
        const kind = source === 'data' ? 'BAD DATA' : 'BAD PARAMETERS'
        super(kind, commonErrors[kind]().text)
        this.parseError = parseError
    }
}
