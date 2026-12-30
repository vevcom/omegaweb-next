import { describe, expect, test } from '@jest/globals'
import dns from 'dns'
import http from 'http'
import net from 'net'
import { once } from 'events'

// An address kept for examples and a name that is never given out, so nothing is reached should the guard be broken.
const address = '192.0.2.1'
const name = 'nowhere.invalid'

/** What the environment has refused. A refusal that is taken does not fail the test. */
function takeRefused(): string[] {
    const take: unknown = Reflect.get(globalThis, 'takeRefused')
    if (typeof take !== 'function') throw new Error('The test environment gives no takeRefused')
    const refused: unknown = Reflect.apply(take, undefined, [])
    return Array.isArray(refused) ? refused.map(String) : []
}

describe('no test reaches another machine', () => {
    const failed = (caller: http.ClientRequest | net.Socket) => new Promise((_, reject) => {
        caller.on('error', reject)
    })

    test.each<[string, string, () => Promise<unknown>]>([
        ['fetch', address, () => fetch(`http://${address}/`)],
        ['fetch', name, () => fetch(`https://${name}/`)],
        ['http.get', address, () => failed(http.get(`http://${address}/`))],
        ['http.get', name, () => failed(http.get(`http://${name}/`))],
        ['net.connect', address, () => failed(net.connect(80, address))],
        ['net.connect', name, () => failed(net.connect({ port: 80, host: name }))],
        ['a look-up of a name', name, () => dns.promises.lookup(name)],
        ['a look-up of its own', 'localhost by a look-up of its own', () => failed(net.connect({
            port: 80,
            host: 'localhost',
            lookup: (_host, _options, callback) => callback(null, [{ address, family: 4 }]),
        }))],
    ])('%s to %s is refused and told of', async (_, host, call) => {
        await expect(call()).rejects.toThrow()

        expect(takeRefused()).toEqual([expect.stringContaining(`tried to reach ${host},`)])
    })

    test.each(['localhost', '127.0.0.1'])('%s is reached', async host => {
        const server = net.createServer(socket => socket.end('here')).listen(0, host)
        await once(server, 'listening')
        const listening = server.address()
        if (typeof listening !== 'object' || listening === null) throw new Error('The server listens at no port')
        const said: unknown[] = await once(net.connect({ port: listening.port, host }), 'data')
        server.close()

        expect(said.map(String)).toEqual(['here'])
        expect(takeRefused()).toEqual([])
    })
})
