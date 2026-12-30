import { describeText } from './withoutSecrets'
import { ParseError, Smorekopp } from '@/services/error'
import { ZodError } from 'zod'
import { types } from 'util'

/** What the log holds of an error. A field that is not named here is left out, since it may hold what is secret. */
type DescribedError = {
    name: string,
    message?: string,
    code?: string | number,
    errorCode?: string,
    errors?: unknown[],
    meta?: { modelName: string },
    type?: string,
    param?: string,
    decline_code?: string,
    statusCode?: number,
    responseCode?: number,
    requestId?: string,
    stack?: string,
    cause?: unknown,
}

const maxDepth = 10
const maxFrames = 50
const maxErrors = 10

/**
 * The name, message, code, stack and cause of an error, and the few other fields that are known to hold nothing secret.
 * The message and the stack are left out when the text of the line, `said`, holds them already.
 */
export function describeError(error: Error, said = '', within: object[] = []): DescribedError {
    const message = messageOf(error)
    const stack = framesOf(error)
    const inside = [...within, error]
    return definedOf({
        name: textIn(error, 'name') ?? 'Error',
        message: [read(error, 'message'), message].some(form => isSaid(form, said)) ? undefined : message,
        code: textIn(error, 'code') ?? numberIn(error, 'code'),
        errorCode: textIn(error, 'errorCode'),
        errors: partsOf(error, inside),
        meta: modelOf(error),
        type: textIn(error, 'type'),
        param: textIn(error, 'param'),
        decline_code: textIn(error, 'decline_code'),
        statusCode: numberIn(error, 'statusCode'),
        responseCode: numberIn(error, 'responseCode'),
        requestId: textIn(error, 'requestId'),
        stack: stack !== undefined && said.includes(stack) ? undefined : stack,
        cause: causeOf(error, inside),
    })
}

/** The value with every error in it described, however deep in lists and plain objects it is. */
export function describeErrorsIn(value: unknown, said = '', within: object[] = []): unknown {
    if (typeof value === 'bigint' || typeof value === 'symbol') return String(value)
    if (typeof value !== 'object' || value === null) return value
    if (within.includes(value)) return '[Circular]'
    if (within.length >= maxDepth) return '[Deeper]'
    if (isError(value)) return describeError(value, said, within)
    const inside = [...within, value]
    if (Array.isArray(value)) return firstErrorsOf(value).map(item => describeErrorsIn(item, said, inside))
    if (!isPlain(value)) return value
    return Object.fromEntries(Object.keys(value).map(key => [key, describeErrorsIn(read(value, key), said, inside)]))
}

/** What was thrown, which the field `error` holds. What is no error may hold anything, so only its known fields are told. */
export function describeThrown(thrown: unknown, said = '', within: object[] = []): unknown {
    return isError(thrown) ? describeErrorsIn(thrown, said, within) : describePart(thrown, within)
}

/** The list, up to its first errors when it has many, since each takes time and a whole stack in the line. */
function firstErrorsOf(list: unknown[]): unknown[] {
    let errors = 0
    const end = list.findIndex(item => isError(item) && ++errors > maxErrors)
    return end === -1 ? list : [...list.slice(0, end), `… (cut, ${list.length - end} more)`]
}

/** Also an error of another realm, such as one Node throws inside jest, which is no instance of the Error there. */
export function isError(value: unknown): value is Error {
    return value instanceof Error || types.isNativeError(value)
}

/** A field, or undefined when it cannot be read, since anything can be thrown and the logger never throws. */
export function read(holder: object, key: string): unknown {
    try {
        return Reflect.get(holder, key)
    } catch {
        return undefined
    }
}

function messageOf(error: Error) {
    if (error instanceof ZodError) {
        return describeText(error.issues.map(({ code, path }) => `${code} at "${path.join('.')}"`).join(', '))
    }
    return textIn(error, 'message')
}

/** The stack without its first lines, which repeat the name and the message. */
function framesOf(error: Error) {
    const stack = read(error, 'stack')
    if (typeof stack !== 'string') return undefined
    const message = read(error, 'message')
    const start = typeof message === 'string' && stack.includes(message) ? stack.indexOf(message) + message.length : 0
    const frames = stack.slice(start).split('\n').filter(line => /^\s+at /.test(line)).slice(0, maxFrames)
    return frames.length > 0 ? frames.join('\n') : undefined
}

/** What a service error tells the user, or what an AggregateError gathers. */
function partsOf(error: Error, within: object[]) {
    if (error instanceof Smorekopp) {
        return error.errors.map(({ path, message }) => definedOf({ path, message: describeText(message) }))
    }
    const parts = read(error, 'errors')
    if (textIn(error, 'name') !== 'AggregateError' || !Array.isArray(parts)) return undefined
    return firstErrorsOf(parts).map(part => describePart(part, within))
}

function modelOf(error: Error) {
    const meta = read(error, 'meta')
    const modelName = typeof meta === 'object' && meta !== null ? textIn(meta, 'modelName') : undefined
    return modelName === undefined ? undefined : { modelName }
}

function causeOf(error: Error, within: object[]) {
    // Its fields and what is wrong with each, which its own message does not say.
    if (error instanceof ParseError) return describePart(error.parseError.error, within)
    return describePart(read(error, 'cause'), within)
}

/** What an error holds that may be another error, or anything else that was thrown. */
function describePart(part: unknown, within: object[]) {
    if (typeof part === 'string') return describeText(part)
    if (typeof part !== 'object' || part === null || isError(part)) return describeErrorsIn(part, '', within)
    // The driver of the database gives its fault as an object, whose `detail` holds the row.
    return definedOf({
        kind: textIn(part, 'kind'),
        code: textIn(part, 'code'),
        originalCode: textIn(part, 'originalCode'),
        message: textIn(part, 'message'),
        originalMessage: textIn(part, 'originalMessage'),
    })
}

/** Whether the text holds the message, as in `failed: ${error}`. A word of it that happens to be the same is no message. */
function isSaid(message: unknown, said: string) {
    return message === '' || (typeof message === 'string' && (said === message || said.includes(`: ${message}`)))
}

function textIn(holder: object, key: string) {
    const value = read(holder, key)
    return typeof value === 'string' ? describeText(value) : undefined
}

function numberIn(holder: object, key: string) {
    const value = read(holder, key)
    return typeof value === 'number' ? value : undefined
}

function isPlain(value: object) {
    const prototype = Reflect.getPrototypeOf(value)
    return prototype === null || Reflect.getPrototypeOf(prototype) === null
}

function definedOf<Fields extends object>(fields: Fields): Fields {
    for (const [key, value] of Object.entries(fields)) if (value === undefined) Reflect.deleteProperty(fields, key)
    return fields
}
