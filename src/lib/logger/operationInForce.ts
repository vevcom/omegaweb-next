import { AsyncLocalStorage } from 'async_hooks'

/** One for the process, hung on `globalThis`, as the watcher of the tables is. */
const stateKey = Symbol.for('omegaweb.operationInForce')
const processWide: typeof globalThis & { [stateKey]?: AsyncLocalStorage<string> } = globalThis
const operationInForce = processWide[stateKey] ??= new AsyncLocalStorage()

/** Runs the operation, with every line that is logged meanwhile stamped with its name. */
export function withLogsOf<Result>(name: string, run: () => Result): Result {
    return operationInForce.run(name, run)
}

/** The innermost operation that runs, as its service and its name there. Empty outside of any. */
export function stampOfOperation(): { service?: string, operation?: string } {
    const [service, ...operation] = operationInForce.getStore()?.split('.') ?? []
    return service === undefined ? {} : { service, operation: operation.join('.') }
}
