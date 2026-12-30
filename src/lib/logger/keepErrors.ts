import { describeError, describeErrorsIn, describeThrown, isError, read } from './describeError'
import { describeText } from './withoutSecrets'
import type winston from 'winston'

/**
 * Makes each level of the logger write every error it is handed, with its message and its stack, and never throw. It
 * stands before winston, which copies an error without these two, and reads what it is given on the way.
 */
export function keepErrors(logger: winston.Logger) {
    for (const level of Object.keys(logger.levels)) {
        Reflect.set(logger, level, (...given: unknown[]) => {
            for (const line of [lineOf, lineOfErrorAlone, lineOfNameAlone]) {
                try {
                    return logger.log({ ...line(given), level })
                } catch {
                    // The next says less, and is the easier to write. After the last there is nothing left to say.
                }
            }
            return logger
        })
    }
    return logger
}

function lineOf(handed: unknown[]) {
    const [first, second] = handed.length === 0 ? [''] : handed
    const [text, given] = typeof first === 'string' ? [first, second] : ['', first]
    if (typeof given !== 'object' || given === null) {
        const isNothing = given === undefined || given === null
        return { message: joined(text, isNothing && typeof first === 'string' ? '' : describeText(String(given))) }
    }
    if (isError(given)) {
        const { message, ...fields } = describeError(given, text)
        return { ...fields, message: joined(text, message) || fields.name }
    }
    const fields = Object.fromEntries(
        Object.keys(given).map(key => {
            const describe = key === 'error' ? describeThrown : describeErrorsIn
            return [key, describe(read(given, key), text, [given])]
        })
    )
    return { ...fields, message: joined(text, fields.message) }
}

/** For an error beside something that cannot be written. */
function lineOfErrorAlone([text, fields]: unknown[]) {
    const error = typeof fields === 'object' && fields !== null ? read(fields, 'error') : undefined
    if (!isError(error)) throw new Error('There is no error beside what could not be written')
    return lineOf([joined(text, '(what stood beside its error could not be written)'), { error }])
}

function lineOfNameAlone(given: unknown[]) {
    const text = typeof given[0] === 'string' ? given[0] : ''
    return { message: joined(text, `(${nameIn(given)} that could not be described)`) }
}

function nameIn(given: unknown[]) {
    const holders = given.filter(value => typeof value === 'object' && value !== null)
    const names = holders.flatMap(holder => [holder, read(holder, 'error')])
        .map(value => (typeof value === 'object' && value !== null ? read(value, 'name') : undefined))
    return names.find((name): name is string => typeof name === 'string' && name !== '') ?? 'something'
}

function joined(...parts: unknown[]) {
    return parts.filter(part => part !== undefined && part !== '').map(String).join(' ')
}
