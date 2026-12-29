import { texts } from './texts'
import { texts as authorizerTexts } from '@/auth/authorizer/texts'
import type { SafeParseError } from 'zod'
import type { LanguageText } from '@/lib/languages'

export const errorCodes = [
    {
        name: 'DUPLICATE',
        httpCode: 409,
        defaultMessage: texts.duplicate,
    },
    {
        name: 'NOT FOUND',
        httpCode: 404,
        defaultMessage: texts.notFound,
    },
    {
        name: 'BAD PARAMETERS',
        httpCode: 400,
        defaultMessage: texts.badParameters,
    },
    {
        name: 'BAD DATA',
        httpCode: 400,
        defaultMessage: texts.badData,
    },
    {
        name: 'UNKNOWN ERROR',
        httpCode: 500,
        defaultMessage: texts.unknownError,
    },
    {
        name: 'JWT EXPIRED',
        httpCode: 401,
        defaultMessage: texts.loginExpired,
    },
    {
        name: 'JWT INVALID',
        httpCode: 401,
        defaultMessage: texts.loginInvalid,
    },
    {
        name: 'SERVER ERROR',
        httpCode: 500,
        defaultMessage: texts.serverError,
    },
    {
        name: 'INVALID CONFIGURATION',
        httpCode: 500,
        defaultMessage: texts.invalidConfiguration,
    },
    {
        name: 'NOT IMPLEMENTED',
        httpCode: 501,
        defaultMessage: texts.notImplemented,
    },
    {
        name: 'INVALID API KEY',
        httpCode: 401,
        defaultMessage: texts.invalidApiKey,
    },
    {
        name: 'UNAUTHORIZED',
        httpCode: 403,
        defaultMessage: authorizerTexts.noAccess,
    },
    {
        name: 'UNAUTHENTICATED',
        httpCode: 401,
        defaultMessage: texts.notSignedIn,
    },
    {
        name: 'UNPERMITTED CASCADE',
        httpCode: 400,
        defaultMessage: texts.unpermittedCascade,
    },
    {
        name: 'DISSALLOWED',
        httpCode: 403,
        defaultMessage: texts.disallowed,
    },
    {
        name: 'INSUFFICIENT FUNDS',
        httpCode: 422,
        defaultMessage: texts.insufficientFunds,
    },
    {
        name: 'ACCOUNT FROZEN',
        httpCode: 422,
        defaultMessage: texts.accountFrozen,
    },
] as const satisfies {
    name: string
    httpCode: number
    defaultMessage: LanguageText
}[]

export type ErrorCode = typeof errorCodes[number]['name']

export type ErrorMessage = {
    path?: (number | string)[],
    message: LanguageText,
}

/** What an error is given to say, where one text stands for a message that names no field. */
export type ErrorMessages = LanguageText | ErrorMessage[]

/**
 * `errorCode` is typed as `Extract<ErrorCode, ValidCodes>` rather than plain `ValidCodes`: for any
 * concrete `ValidCodes` the two are the same, but `instanceof Smorekopp` narrows to `Smorekopp<any>`,
 * and there `Extract` still yields the full `ErrorCode` union instead of `any`.
 */
export class Smorekopp<ValidCodes extends ErrorCode = ErrorCode> extends Error {
    errorCode: Extract<ErrorCode, ValidCodes>
    errors: ErrorMessage[]

    constructor(errorCode: Extract<ErrorCode, ValidCodes>, errors?: ErrorMessages) {
        super(errorCode)

        this.errorCode = errorCode
        this.errors = asErrorMessages(errors) ?? []
        this.name = 'ServiceError'
    }

    get httpCode() {
        return errorCodes.find((code) => code.name === this.errorCode)?.httpCode ?? 500
    }
}

//TODO: Actually start to use the serviceCausedError field.
export type ServiceErrorCode = Exclude<ErrorCode, 'UNAUTHENTICATED' | 'UNAUTHORIZED'>
export class ServiceError extends Smorekopp<ServiceErrorCode> {
    public serviceCausedError: string | undefined
    constructor(errorCode: ServiceErrorCode, errors: ErrorMessages, serviceCausedError?: string) {
        super(errorCode, errors)
        this.serviceCausedError = serviceCausedError
    }
}

/**
 * An operation's input failed its schema: BAD PARAMETERS when it was the params, BAD DATA when it
 * was the data a client writes.
 */
export class ParseError<Input> extends Smorekopp<'BAD PARAMETERS' | 'BAD DATA'> {
    public parseError: SafeParseError<Input>
    constructor(parseError: SafeParseError<Input>, source: 'params' | 'data') {
        if (source === 'data') super('BAD DATA', texts.badData)
        else super('BAD PARAMETERS', texts.badParameters)
        this.parseError = parseError
    }
}

export function asErrorMessages(errors: ErrorMessages | undefined): ErrorMessage[] | undefined {
    return errors === undefined || Array.isArray(errors) ? errors : [{ message: errors }]
}

export function getHttpErrorCode(errorType: ErrorCode): number {
    for (const error of errorCodes) {
        if (error.name === errorType) return error.httpCode
    }
    return 500
}
