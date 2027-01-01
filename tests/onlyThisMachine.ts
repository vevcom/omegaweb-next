import dgram from 'dgram'
import dns from 'dns'
import net from 'net'

/**
 * Lets this process reach no host but this machine and the tests' own database and Redis, from when it is imported.
 * What is refused is kept too, so a test fails also when the code it runs swallows the error of its call.
 *
 * It is loaded by the test environment and the global set-up, and never by a test: each copy wraps the methods again.
 * Every connection goes through `net.Socket`, also those of `fetch`, `http`, `https` and `tls`. A process or a worker
 * thread that a test starts has modules of its own, and is not held.
 */
const refused: Error[] = []

/** What has been refused since this was last asked. */
export function takeRefused() {
    return refused.splice(0)
}

guard(net.Socket.prototype, 'connect', hostOfConnect, (socket, error) => {
    if (!(socket instanceof net.Socket)) throw error
    // Not at once, since who opens a socket listens for its errors first when it is handed back.
    Reflect.set(socket, 'connecting', true)
    process.nextTick(() => socket.destroy(error))
    return socket
})
for (const method of ['send', 'connect']) {
    guard(dgram.Socket.prototype, method, args => args.slice(1).find(arg => typeof arg === 'string'), (_, error) => {
        throw error
    })
}

// A look-up asks a name server, though nothing is connected to.
for (const lookups of [dns, dns.Resolver.prototype]) {
    guardLookups(lookups, (_, error, args) => {
        const callback = args[args.length - 1]
        if (typeof callback !== 'function') throw error
        process.nextTick(callback, error)
    })
}
for (const lookups of [dns.promises, dns.promises.Resolver.prototype]) {
    guardLookups(lookups, (_, error) => Promise.reject(error))
}

type Refuse = (self: unknown, error: Error, args: unknown[]) => unknown

function guardLookups(lookups: object, refuse: Refuse) {
    const methods = Reflect.ownKeys(lookups).filter(key => /^(lookup|resolve|reverse)/.test(String(key)))
    for (const method of methods) guard(lookups, method, ([host]) => host, refuse)
}

/** Puts a check of the host before a method. */
function guard(holder: object, method: string | symbol, hostOf: (args: unknown[]) => unknown, refuse: Refuse) {
    const original: unknown = Reflect.get(holder, method)
    if (typeof original !== 'function') throw new Error(`There is no ${String(method)} to guard`)

    Reflect.set(holder, method, function guarded(this: unknown, ...args: unknown[]): unknown {
        const host = hostOf(args)
        if (typeof host !== 'string' || isOwn(host)) {
            const result: unknown = Reflect.apply(original, this, args)
            return result
        }

        const error = new Error(`A test tried to reach ${host}, and no test may reach another machine. Mock the call. `
            + 'If this test does not make it, one that ended before it did.')
        Error.captureStackTrace(error, guarded)
        refused.push(error)
        return refuse(this, error, args)
    })
}

/** The host a socket is told to connect to, or undefined when it is this machine or a file. */
function hostOfConnect(args: unknown[]): unknown {
    // `net.connect` hands over its arguments as one list.
    const given: unknown[] = Array.isArray(args[0]) ? args[0] : args
    const [target, host] = given
    if (typeof target !== 'object' || target === null) return host
    const named: unknown = Reflect.get(target, 'host')
    if (typeof Reflect.get(target, 'lookup') !== 'function') return named
    // It may answer any address to any name.
    return `${typeof named === 'string' ? named : 'localhost'} by a look-up of its own`
}

function isOwn(host: string) {
    if (host === '' || host === 'localhost' || host === '::1' || (net.isIPv4(host) && host.startsWith('127.'))) return true
    return [process.env.DB_URI, process.env.REDIS_URL].some(url => (
        url !== undefined && URL.canParse(url) && new URL(url).hostname === host
    ))
}
