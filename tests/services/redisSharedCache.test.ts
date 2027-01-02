import logger from '@/lib/logger'
import {
    RedisSharedCache, redisUrl, SHARED_CACHE_REDIS_TIMEOUT_MS, SILENT_CONNECTION_MS,
} from '@/lib/redisSharedCache'
import { SHARED_CACHE_TIME_LIMIT_MS, SharedCache, SharedCacheKey } from '@/lib/sharedCache'
import { prisma } from '@/prisma-pn-client-instance'
import { byHand, deleteWritesOfNamespaces, newNamespace, writesOf } from 'tests/redis'
import { afterAll, afterEach, describe, expect, jest, test } from '@jest/globals'
import { randomUUID } from 'crypto'
import net, { createServer, connect, Socket } from 'net'
import { types } from 'util'
import type { Act } from 'tests/redis'
import type { Server } from 'net'

const quotesTable = new Set(['OmegaQuote'])
const caches: RedisSharedCache[] = []
const redisUsers: string[] = []
const closings: (() => Promise<void>)[] = []
const url = redisUrl
const describeWithRedis = url ? describe : describe.skip

afterEach(async () => {
    caches.splice(0).forEach(cache => cache.stop())
    jest.restoreAllMocks()
    await Promise.all(closings.splice(0).map(close => close()))
})

afterAll(async () => {
    await deleteWritesOfNamespaces()
    if (redisUsers.length > 0) await byHand(client => client.aclDelUser(redisUsers))
})

describeWithRedis('two processes with one cache in Redis', () => {
    test('give an answer read in one in the other', async () => {
        const [first, second] = await processes()
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(first)
        await quotes.from(second)

        expect(quotes.runs).toHaveBeenCalledTimes(1)
    })

    test('give no answer of a table in one once a write to it is told in the other, and still those of others', async () => {
        const [first, second] = await processes()
        const quotes = read(() => prisma.omegaQuote.count())
        const licenses = read(() => prisma.license.count())

        await quotes.from(first)
        await licenses.from(first)
        await second.tell(quotesTable)
        await quotes.from(first)
        await licenses.from(first)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
        expect(licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('keep no usable answer of a read in one when a write in the other was told while it ran', async () => {
        const [first, second] = await processes()
        const slow = slowRead()

        const underWay = slow.from(first)
        await slow.waiting
        await second.tell(quotesTable)
        slow.open()
        await underWay
        await slow.from(second)

        expect(slow.runs).toHaveBeenCalledTimes(2)
    })

    test('give no answer read by a process of another build', async () => {
        if (!url) throw new Error('REDIS_URL is not set')
        const namespace = newNamespace()
        const builds = ['a build', 'the next build'].map(build => new RedisSharedCache(url, build, namespace))
        caches.push(...builds)
        await Promise.all(builds.map(cache => cache.whenReady()))
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(builds[0])
        await quotes.from(builds[1])

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('keep nothing of a process with no version, as the worker, and still be told of its writes', async () => {
        if (!url) throw new Error('REDIS_URL is not set')
        const namespace = newNamespace()
        const [app] = await processes(url, namespace)
        const worker = new RedisSharedCache(url, null, namespace)
        caches.push(worker)
        await worker.whenReady()
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(worker)
        await quotes.from(worker)
        await quotes.from(app)
        await worker.tell(quotesTable)
        await quotes.from(app)

        expect(quotes.runs).toHaveBeenCalledTimes(4)
    })

    test('give a date back as a date', async () => {
        const [first, second] = await processes()
        const dated = read(async () => ({ count: await prisma.omegaQuote.count(), at: new Date(0) }))

        await dated.from(first)
        const given = await dated.from(second)

        expect(dated.runs).toHaveBeenCalledTimes(1)
        expect(types.isDate(given.at)).toBe(true)
    })

    test('give no answer kept before a write one of them made while it could not reach Redis', async () => {
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url)
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(second)
        proxy.cut()
        await first.tell(quotesTable)
        proxy.mend()
        await untilItKeeps(first)
        await quotes.from(second)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('wait no longer than the time limit for a Redis that answers nothing, and give no answer kept before', async () => {
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url)
        const quotes = read(() => prisma.omegaQuote.count())
        const licenses = read(() => prisma.license.count())

        await quotes.from(second)
        proxy.stall()
        const startedAt = Date.now()
        await first.tell(quotesTable)
        await licenses.from(first)
        await licenses.from(first)
        const waited = Date.now() - startedAt
        expect(licenses.runs).toHaveBeenCalledTimes(2)

        proxy.unstall()
        await untilItKeeps(first)
        await quotes.from(second)

        expect(waited).toBeLessThan(SHARED_CACHE_REDIS_TIMEOUT_MS + 200)
        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('leave the answers of the other usable when an ask of one timed out', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url)
        const quotes = read(() => prisma.omegaQuote.count())
        const licenses = read(() => prisma.license.count())

        await quotes.from(second)
        proxy.stall()
        await licenses.from(first)
        proxy.unstall()
        await untilItKeeps(first)
        await quotes.from(second)

        expect(warn).toHaveBeenCalledTimes(1)
        expect(quotes.runs).toHaveBeenCalledTimes(1)
    })

    test('give no answer kept before a write one of them made between a timeout and Redis answering it again', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url)
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(second)
        proxy.stall()
        await read(() => prisma.license.count()).from(first)
        await first.tell(quotesTable)
        proxy.unstall()
        await untilItKeeps(first)
        await quotes.from(second)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('give no answer kept before a write one of them made while Redis was being told that it is back', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url)
        const quotes = read(() => prisma.omegaQuote.count())

        proxy.cut()
        await first.tell(quotesTable)
        const toldOfUnknownTables = proxy.stallOnceSent('unknown')
        proxy.mend()
        await toldOfUnknownTables
        await quotes.from(second)
        await first.tell(quotesTable)
        proxy.unstall()
        await untilItKeeps(first)
        await quotes.from(second)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('keep nothing of a read begun before the connection was lost, whose count Redis may have lost', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const namespace = newNamespace()
        const proxy = await proxyToRedis()
        const [first, second] = await processes(proxy.url, namespace)
        const slow = slowRead()

        const underWay = slow.from(first)
        await slow.waiting
        proxy.cut()
        await byHand(client => client.del(writesOf(namespace)))
        proxy.mend()
        await untilItKeeps(first)
        for (let count = 0; count < 5; count++) await second.tell(new Set(['License']))
        slow.open()
        await underWay
        await slow.from(second)

        expect(slow.runs).toHaveBeenCalledTimes(2)
    })

    test('join no read begun before the connection was lost, also when the count is the same again', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const namespace = newNamespace()
        const proxy = await proxyToRedis()
        const [first] = await processes(proxy.url, namespace)
        const { promise: waiting, resolve: wait } = Promise.withResolvers<void>()
        const { promise: opened, resolve: open } = Promise.withResolvers<void>()
        let stored = 'before the write'
        const held = read(async () => {
            const answer = stored
            await prisma.omegaQuote.count()
            wait()
            await opened
            return answer
        })

        const count = await byHand(client => client.hGet(writesOf(namespace), 'count'))
        const underWay = held.from(first)
        await waiting
        proxy.cut()
        stored = 'after the write'
        await first.tell(quotesTable)
        proxy.mend()
        await untilItKeeps(first)
        await byHand(client => client.hSet(writesOf(namespace), 'count', count ?? ''))
        const asking = held.from(first)
        // Redis answers in order, so the one asking has joined or begun a read once this has its answer.
        await read(() => prisma.license.count()).from(first)
        open()

        expect(await asking).toBe('after the write')
        expect(await underWay).toBe('before the write')
    })

    test('ask and tell a Redis that has lost their scripts, as one restarted has', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const [first, second] = await processes()
        const quotes = read(() => prisma.omegaQuote.count())
        const loseScripts = () => byHand(client => client.scriptFlush())

        await loseScripts()
        await quotes.from(first)
        await loseScripts()
        await quotes.from(second)
        expect(quotes.runs).toHaveBeenCalledTimes(1)

        await loseScripts()
        await second.tell(quotesTable)
        await quotes.from(first)
        expect(quotes.runs).toHaveBeenCalledTimes(2)
        expect(warn).not.toHaveBeenCalled()
    })

    test('replace a connection that stops answering, let it go, and are back on the new one', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const proxy = await proxyToRedis()
        const [first] = await processes(proxy.url)

        proxy.swallow()
        await first.tell(quotesTable)
        await untilItKeeps(first)

        expect(proxy.connections()).toBe(2)
        expect(proxy.openConnections()).toBe(1)
        expect(warn).toHaveBeenCalledTimes(1)
    }, 20_000)

    test('make no new connection when theirs is idle after a late answer, nor once stopped while it is silent', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const [toIdle, toSilent] = [await proxyToRedis(), await proxyToRedis()]
        const [idle] = await processes(toIdle.url)
        const [stopped] = await processes(toSilent.url)

        toIdle.stall()
        await idle.tell(quotesTable)
        toIdle.unstall()
        await untilItKeeps(idle)
        toSilent.swallow()
        await stopped.tell(quotesTable)
        stopped.stop()
        await new Promise(resolve => setTimeout(resolve, SILENT_CONNECTION_MS + 1000))

        expect(toIdle.connections()).toBe(1)
        expect(toSilent.connections()).toBe(1)
    }, 20_000)

    test('let their connection go when they are stopped, also before it is up, and say nothing of it', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const proxy = await proxyToRedis()
        const [first] = await processes(proxy.url)
        const connecting = new RedisSharedCache(proxy.url, 'test', newNamespace())

        connecting.stop()
        await until(() => proxy.connections() === 2)
        const asking = read(() => prisma.omegaQuote.count()).from(first)
        first.stop()
        await asking
        await until(() => proxy.openConnections() === 0)

        expect(warn).not.toHaveBeenCalled()
    })

    test('log once that Redis is away, and once that it is back, when it answers and refuses what is asked', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const info = jest.spyOn(logger, 'info').mockImplementation(() => logger)
        const [ofWrongType, noNumber, toRefuseToKeep] = [newNamespace(), newNamespace(), newNamespace()]
        const user = await redisUser()
        const refusals: { namespace: string, through?: string, refuse: Act, allow: Act, said: string }[] = [{
            namespace: ofWrongType,
            refuse: client => client.set(writesOf(ofWrongType), 'no hash'),
            allow: client => client.del(writesOf(ofWrongType)),
            said: 'WRONGTYPE',
        }, {
            namespace: noNumber,
            refuse: client => client.hSet(writesOf(noNumber), 'count', 'none'),
            allow: client => client.del(writesOf(noNumber)),
            said: 'no count of writes',
        }, {
            // As one out of memory does, which answers what only reads.
            namespace: toRefuseToKeep,
            through: user.url,
            refuse: client => client.aclSetUser(user.name, '-hset'),
            allow: client => client.aclSetUser(user.name, '+hset'),
            said: 'permissions',
        }]
        const refused = await Promise.all(refusals.map(async ({ namespace, through, refuse }) => {
            const [cache] = await processes(through, namespace)
            await byHand(client => client.del(writesOf(namespace)))
            await byHand(refuse)
            return { cache, quotes: read(() => prisma.omegaQuote.count()) }
        }))

        const refusedUntil = Date.now() + 3500
        await Promise.all(refused.map(async ({ cache, quotes }) => {
            while (Date.now() < refusedUntil) await quotes.from(cache)
        }))
        for (const { said } of refusals) expect(warn).toHaveBeenCalledWith(expect.stringContaining(said))
        expect(warn).toHaveBeenCalledTimes(refusals.length)
        expect(info).not.toHaveBeenCalled()
        for (const { cache } of refused) await expect(cache.assertAnswers()).rejects.toThrow()

        for (const { allow } of refusals) await byHand(allow)
        await Promise.all(refused.map(({ cache }) => untilItKeeps(cache)))
        for (const { cache } of refused) await cache.assertAnswers()
        expect(warn).toHaveBeenCalledTimes(refusals.length)
        expect(info).toHaveBeenCalledTimes(refusals.length)
    }, 20_000)

    test('ask and tell Redis as a user who may not delete', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const user = await redisUser()
        await byHand(client => client.aclSetUser(user.name, '-del'))
        const [first] = await processes(user.url)
        const quotes = read(() => prisma.omegaQuote.count())

        const endsAt = Date.now() + 2500
        let writes = 0
        while (Date.now() < endsAt) {
            await quotes.from(first)
            await quotes.from(first)
            await first.tell(quotesTable)
            writes++
        }

        expect(warn).not.toHaveBeenCalled()
        expect(quotes.runs).toHaveBeenCalledTimes(writes)
    })

    test('take an answer that came while the event loop was held longer than the time limit', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const [first] = await processes()
        const licenses = read(() => prisma.license.count())

        const asking = licenses.from(first)
        await new Promise(resolve => setImmediate(resolve))
        const heldUntil = Date.now() + SHARED_CACHE_REDIS_TIMEOUT_MS + 50
        while (Date.now() < heldUntil) { /* a render that holds the event loop */ }
        await asking
        await licenses.from(first)

        expect(warn).not.toHaveBeenCalled()
        expect(licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('give no answer kept before a write Redis refused to count', async () => {
        jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const namespace = newNamespace()
        const [first, second] = await processes(url, namespace)
        const quotes = read(() => prisma.omegaQuote.count())
        const writes = writesOf(namespace)

        await quotes.from(second)
        await byHand(async client => {
            const counts = await client.hGetAll(writes)
            await client.del(writes)
            await client.set(writes, 'what a tell cannot count on')
            await first.tell(quotesTable)
            await client.del(writes)
            await client.hSet(writes, counts)
        })
        await untilItKeeps(first)
        await quotes.from(second)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('give no answer kept before Redis lost its count of writes, once a write is told', async () => {
        const namespace = newNamespace()
        const [first, second] = await processes(url, namespace)
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(first)
        await byHand(client => client.del(writesOf(namespace)))
        await second.tell(quotesTable)
        await quotes.from(first)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('let an answer expire within the time limit from when its read began, and never the count of writes', async () => {
        const namespace = newNamespace()
        const [first] = await processes(url, namespace)
        const slow = slowRead()

        const beganAt = Date.now()
        const underWay = slow.from(first)
        await slow.waiting
        jest.spyOn(Date, 'now').mockReturnValue(beganAt + SHARED_CACHE_TIME_LIMIT_MS - 10_000)
        slow.open()
        await underWay
        const [ofAnswer, ofWrites] = await byHand(async client => {
            const [answer] = await client.keys(`{${namespace}}:answer:*`)
            return [await client.pTTL(answer), await client.pTTL(writesOf(namespace))]
        })

        expect(ofAnswer).toBeGreaterThan(0)
        expect(ofAnswer).toBeLessThanOrEqual(11_000)
        expect(ofWrites).toBe(-1)
    })

    test('read again, and keep anew, an answer whose bytes do not deserialize', async () => {
        const namespace = newNamespace()
        const [first] = await processes(url, namespace)
        const quotes = read(() => prisma.omegaQuote.count())

        const answer = await quotes.from(first)
        await byHand(async client => {
            const [key] = await client.keys(`{${namespace}}:answer:*`)
            await client.hSet(key, 'bytes', Buffer.from([0xff, 0x0f, 0x99, 0x01]))
        })
        const given = [await quotes.from(first), await quotes.from(first)]

        expect(given).toEqual([answer, answer])
        expect(quotes.runs).toHaveBeenCalledTimes(2)
    })
})

describe('a cache in Redis that cannot be reached', () => {
    test('reads every time, is told of a write without waiting, and logs it once', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        let tries = 0
        const server = createServer(socket => {
            tries++
            socket.destroy()
        })
        const away = new RedisSharedCache(await urlOf(server), 'test', randomUUID())
        caches.push(away)
        const quotes = read(() => prisma.omegaQuote.count())

        await quotes.from(away)
        const startedAt = Date.now()
        await away.tell(quotesTable)
        const waited = Date.now() - startedAt
        await quotes.from(away)
        await until(() => tries > 2)

        expect(quotes.runs).toHaveBeenCalledTimes(2)
        expect(waited).toBeLessThan(SHARED_CACHE_REDIS_TIMEOUT_MS)
        expect(warn).toHaveBeenCalledTimes(1)
    })

    test('connects anew when a connection it is given says nothing', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        let connections = 0
        const server = createServer(socket => {
            connections++
            // What is not read never ends.
            socket.resume()
        })
        caches.push(new RedisSharedCache(await urlOf(server), 'test', randomUUID()))

        await until(() => connections > 1)

        expect(warn).toHaveBeenCalledTimes(1)
    }, 20_000)

    test('logs no password a Redis that does not know what it is sent answers with', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
        const server = createServer(socket => {
            const refusal = "-ERR unknown command 'HELLO', with args beginning with: '3' 'AUTH' 'default' 'hemmelig'\r\n"
            socket.on('error', () => {}).on('data', () => socket.write(refusal))
        })
        caches.push(new RedisSharedCache((await urlOf(server)).replace('//', '//:hemmelig@'), 'test', randomUUID()))

        await until(() => warn.mock.calls.length > 0)

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknown command'))
        expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('hemmelig'))
    })
})

describe('a cache in Redis whose url cannot be read', () => {
    afterEach(() => SharedCache.stopForProcess())

    test.each([
        ['a sign of a url in its password', 'redis://:gjemt#hemmelig@redis.vert:6379'],
        ['a password that is not percent-encoded', 'redis://:gjemt%zzhemmelig@redis.vert:6379'],
        ['no url at all', 'gjemt hemmelig redis.vert'],
        ['digits before a # in its password, the user an address', 'redis://127.0.0.1:1234#melig@redis:6379'],
        ['digits before a ? in its password, the user an address', 'redis://127.0.0.1:12345?melig@redis:6379'],
        ['digits before a # in its password', 'redis://default:1234#melig@redis:6379'],
        ['a # in the password, put as the user', 'redis://hemm#elig@redis:6379'],
    ])('has the process read every time, connects to nothing, and logs once why: %s', async (_, unreadable) => {
        const logged = [
            jest.spyOn(logger, 'error').mockImplementation(() => logger),
            jest.spyOn(logger, 'warn').mockImplementation(() => logger),
            jest.spyOn(logger, 'info').mockImplementation(() => logger),
        ]
        const connected = jest.spyOn(net, 'createConnection').mockImplementation(() => new Socket())
        const quotes = read(() => prisma.omegaQuote.count())

        const cache = RedisSharedCache.beginForProcess(unreadable, 'test')
        const answers = [await quotes.from(cache), await quotes.from(cache)]
        await prisma.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })

        expect(answers).toEqual([await prisma.omegaQuote.count(), await prisma.omegaQuote.count()])
        expect(quotes.runs).toHaveBeenCalledTimes(2)
        expect(connected).not.toHaveBeenCalled()
        const lines = logged.flatMap(({ mock }) => mock.calls.map(args => JSON.stringify(args)))
        expect(lines).toEqual([expect.stringContaining('REDIS_URL')])
        expect(lines[0]).not.toMatch(/gjemt|hemm|elig|vert|default|127|1234|6379|redis:/)
    })
})

/** Two processes of one build that share one cache, ready to be asked. */
async function processes(through = url, namespace = newNamespace()) {
    if (!through || !url) throw new Error('REDIS_URL is not set')
    const both = [new RedisSharedCache(through, 'test', namespace), new RedisSharedCache(url, 'test', namespace)]
    caches.push(...both)
    await Promise.all(both.map(cache => cache.whenReady()))
    return both
}

/** A shared read, asked of a cache directly as `serviceOperation.ts` asks it. */
function read<Answer>(answer: () => Promise<Answer>) {
    const runs = jest.fn()
    const key = new SharedCacheKey<Answer>(randomUUID())
    return {
        from: (cache: RedisSharedCache) => cache.remember(key, async () => {
            runs()
            return await answer()
        }, {}),
        runs,
    }
}

/** A read of the quotes, which has read them once `waiting` resolves and answers once it is opened. */
function slowRead() {
    const { promise: waiting, resolve: wait } = Promise.withResolvers<void>()
    const { promise: opened, resolve: open } = Promise.withResolvers<void>()
    return {
        ...read(async () => {
            const count = await prisma.omegaQuote.count()
            wait()
            await opened
            return count
        }),
        waiting,
        open,
    }
}

/** A user of Redis who may do everything, until a test says otherwise. */
async function redisUser() {
    const [name, password] = [randomUUID(), randomUUID()]
    redisUsers.push(name)
    await byHand(client => client.aclSetUser(name, ['on', `>${password}`, '~*', '+@all']))
    const asUser = new URL(url ?? '')
    asUser.username = name
    asUser.password = password
    return { name, url: asUser.href }
}

/**
 * Passes what is sent on to Redis and back, until it is cut, and again once it is mended. Stalled, it
 * holds Redis's answers back until it is unstalled, as a Redis that is slow or paused. Those it swallows
 * stay open and pass nothing more, as when the network drops a connection without a word.
 */
async function proxyToRedis() {
    const target = new URL(url ?? '')
    const sockets = new Set<Socket>()
    let isCut = false
    let isStalled = false
    let connections = 0
    let stallsOnce = { text: '', isSent: () => {} }
    const held: Buffer[] = []
    let answer = () => {}
    const swallowed = new Set<Socket>()
    const open = new Set<Socket>()
    const server = createServer(socket => {
        if (isCut) {
            socket.destroy()
            return
        }
        const upstream = connect(Number(target.port || 6379), target.hostname)
        connections++
        open.add(socket)
        socket.on('data', (data: Buffer) => {
            if (swallowed.has(socket)) return
            if (stallsOnce.text && data.includes(stallsOnce.text)) {
                isStalled = true
                stallsOnce.isSent()
                stallsOnce.text = ''
            }
            upstream.write(data)
        })
        upstream.on('data', (data: Buffer) => {
            if (swallowed.has(socket)) return
            if (isStalled) held.push(data)
            else socket.write(data)
        })
        answer = () => held.splice(0).forEach(data => socket.write(data))
        const close = () => {
            open.delete(socket)
            socket.destroy()
            upstream.destroy()
        }
        socket.on('close', close).on('error', close)
        upstream.on('close', close).on('error', close)
        sockets.add(socket).add(upstream)
    })
    return {
        url: await urlThrough(server),
        cut: () => {
            isCut = true
            sockets.forEach(socket => socket.destroy())
        },
        mend: () => {
            isCut = false
        },
        stall: () => {
            isStalled = true
        },
        /** Stalls once the text is sent to Redis, which is when what it returns resolves. */
        stallOnceSent: (text: string) => new Promise<void>(isSent => {
            stallsOnce = { text, isSent }
        }),
        swallow: () => open.forEach(socket => swallowed.add(socket)),
        connections: () => connections,
        openConnections: () => open.size,
        unstall: () => {
            isStalled = false
            answer()
        },
    }
}

/** The url of Redis, its user, password and database too, with the server in its place. */
async function urlThrough(server: Server) {
    const through = new URL(url ?? '')
    through.host = new URL(await urlOf(server)).host
    return through.href
}

/** Has the server listen until the test is over. */
async function urlOf(server: Server) {
    closeAfterTest(server)
    await new Promise<void>(resolve => server.listen(0, 'localhost', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('The server has no port')
    return `redis://localhost:${address.port}`
}

function closeAfterTest(server: Server) {
    const sockets = new Set<Socket>()
    server.on('connection', socket => sockets.add(socket))
    closings.push(() => new Promise(resolve => {
        server.close(() => resolve())
        sockets.forEach(socket => socket.destroy())
    }))
}

/** Redis is back for the cache once an answer it reads is kept, and given to it again. */
function untilItKeeps(cache: RedisSharedCache) {
    const licenses = read(() => prisma.license.count())
    return until(async () => {
        await licenses.from(cache)
        const runs = licenses.runs.mock.calls.length
        await licenses.from(cache)
        return licenses.runs.mock.calls.length === runs
    })
}

async function until(isDone: () => boolean | Promise<boolean>) {
    for (let tries = 0; tries < 150; tries++) {
        if (await isDone()) return
        await new Promise(resolve => setTimeout(resolve, 100))
    }
    throw new Error('Never done')
}
