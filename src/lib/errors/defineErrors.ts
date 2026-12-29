import type { ErrorData, ErrorKind, SmorekoppType } from './error'
import type { WrittenText } from '@/lib/languages'

type Declaration = { kind: ErrorKind, text: WrittenText | ((data: never) => WrittenText) }

/** A function for each error, given the data its text is made from, and nothing where the text is fixed. */
type Errors<Service extends string, Declared> = {
    readonly [Name in keyof Declared & string]:
        Declared[Name] extends { text: WrittenText | (() => WrittenText) }
            ? () => SmorekoppType<`${Service}.${Name}`, Record<never, never>>
            : Declared[Name] extends { text: (data: infer Data extends ErrorData) => WrittenText }
                ? (data: Data) => SmorekoppType<`${Service}.${Name}`, Data>
                : never
}

/**
 * Declares the errors of a service, in its `errors.ts`: the kind of each, and its text or a function that makes the
 * text from the data. The code of an error is the name of the service and its own, as `lockers.locations.hasLockers`.
 *
 * @example
 * const lockerLocationErrors = defineErrors('lockers.locations', {
 *     hasLockers: {
 *         kind: 'UNPERMITTED CASCADE',
 *         text: ({ lockers }: { lockers: number }) => ({ nb: `Lokasjonen har ${lockers} skap.` }),
 *     },
 * })
 * throw new Smorekopp(lockerLocationErrors.hasLockers({ lockers: 14 }))
 */
export function defineErrors<const Service extends string, const Declared extends Record<string, Declaration>>(
    service: Service,
    declared: Declared,
): Errors<Service, Declared>
export function defineErrors(service: string, declared: Record<string, Declaration>): object {
    return Object.fromEntries(Object.entries(declared).map(([name, { kind, text }]) => [
        name,
        (data: never) => ({
            code: `${service}.${name}`,
            kind,
            data: data ?? {},
            text: typeof text === 'function' ? text(data) : text,
        }),
    ]))
}
