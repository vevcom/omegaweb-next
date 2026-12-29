import '@ow-server-only'
import { Smorekopp } from './error'
import type { AnswerOf } from '@vevcom/status'

const MINUTE_MS = 60 * 1000

/** How many minutes the load is of, with the one under way. */
export const LOAD_MINUTES = 5

const ERRORS_KEPT_PER_SERVICE = 5

type Use = { calls: number, failed: number, tookMs: number }
type UseByService = Map<string, Use>
type ErrorLine = AnswerOf<'lines'>['lines'][number]

type OperationUse = {
    /** The use in each of the last minutes, by the number of the minute. */
    minutes: Map<number, UseByService>,
    /** The last errors of each service, the newest first. */
    errors: Map<string, ErrorLine[]>,
    /** The errors that are told already, since one passes through each operation around the one that failed. */
    told: WeakSet<Error>,
    /** What an error was thrown in place of, kept beside it, so that whoever gets the error sees nothing of that. */
    replaced: WeakMap<Error, unknown>,
}

/** One for the process, hung on `globalThis`, as the watcher of the tables is. */
const stateKey = Symbol.for('omegaweb.operationUse')
const processWide: typeof globalThis & { [stateKey]?: OperationUse } = globalThis
const state: OperationUse = processWide[stateKey] ??= {
    minutes: new Map(), errors: new Map(), told: new WeakSet(), replaced: new WeakMap(),
}

/** Runs the operation and counts it on its service, whose name is the first part of the operation's. */
export async function recordUse<Result>(name: string, run: () => Promise<Result>): Promise<Result> {
    const [service, ...operation] = name.split('.')
    const startedAt = performance.now()
    const result = await run().catch((error: unknown) => {
        const isFault = !(error instanceof Smorekopp) || error.httpCode >= 500
        count(service, startedAt, isFault ? 1 : 0)
        if (isFault && error instanceof Error) keepError(service, operation.join('.'), error)
        throw error
    })
    count(service, startedAt, 0)
    return result
}

/** Remembers what the error is thrown in place of, so that `errors` can tell what kind it was. */
export function inPlaceOf<Given extends Error>(replaced: unknown, error: Given): Given {
    state.replaced.set(error, replaced)
    return error
}

/** What each service was used in the last minutes, the most used first. */
export function readLoad(now = Date.now()): AnswerOf<'numbers'> {
    const total: UseByService = new Map()
    Array.from(state.minutes)
        .filter(([minute]) => isRecent(minute, now))
        .flatMap(([, uses]) => Array.from(uses))
        .forEach(([service, use]) => add(total, service, use))
    return {
        columns: ['Kall', 'Feil', 'Tid per kall (ms)'],
        rows: Array.from(total)
            .sort(([, one], [, other]) => other.calls - one.calls)
            .map(([name, { calls, failed, tookMs }]) => {
                const tookMsPerCall = Math.round(tookMs / calls * 10) / 10
                return { name, numbers: [calls, failed, tookMsPerCall] }
            }),
    }
}

/** The last errors of every service, the newest first. */
export function readLastErrors(): AnswerOf<'lines'> {
    return { lines: Array.from(state.errors.values()).flat().sort((one, other) => other.at.localeCompare(one.at)) }
}

function count(service: string, startedAt: number, failed: number) {
    const now = Date.now()
    const minute = Math.floor(now / MINUTE_MS)
    const uses = state.minutes.get(minute) ?? new Map<string, Use>()
    if (uses.size === 0) {
        state.minutes.set(minute, uses)
        Array.from(state.minutes.keys())
            .filter(kept => !isRecent(kept, now))
            .forEach(kept => state.minutes.delete(kept))
    }
    add(uses, service, { calls: 1, failed, tookMs: performance.now() - startedAt })
}

function add(uses: UseByService, service: string, { calls, failed, tookMs }: Use) {
    const use = uses.get(service)
    uses.set(service, use
        ? { calls: use.calls + calls, failed: use.failed + failed, tookMs: use.tookMs + tookMs }
        : { calls, failed, tookMs })
}

function isRecent(minute: number, now: number): boolean {
    return minute > Math.floor(now / MINUTE_MS) - LOAD_MINUTES
}

function keepError(service: string, operation: string, error: Error) {
    const replaced = state.replaced.get(error)
    const passed = replaced instanceof Error ? [error, replaced] : [error]
    const isTold = passed.some(one => state.told.has(one))
    passed.forEach(one => state.told.add(one))
    if (isTold) return
    const kind = kindOf(replaced instanceof Error ? replaced : error)
    const line = { at: new Date().toISOString(), source: service, text: `${operation}: ${kind}` }
    state.errors.set(service, [line, ...state.errors.get(service) ?? []].slice(0, ERRORS_KEPT_PER_SERVICE))
}

/** What kind of error it is, and never its message, which may hold what a user wrote. */
function kindOf(error: Error): string {
    if (error instanceof Smorekopp) return error.errorCode
    return 'code' in error && typeof error.code === 'string' ? `${error.name} ${error.code}` : error.name
}
