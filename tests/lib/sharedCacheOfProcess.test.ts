import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { createServer } from 'net'
import type { Worker } from '@/workers/types'

// Each process reads REDIS_URL as its modules load, so every test loads them anew.
beforeEach(() => {
    jest.resetModules()
    jest.doMock('../../src/lib/sites/loadDomainConfig', () => ({ loadDomainConfig: () => {} }))
})

afterEach(async () => {
    const { SharedCache } = await import('@/lib/sharedCache')
    SharedCache.stopForProcess()
    jest.restoreAllMocks()
})

const unreadable = 'redis://:pa#ss@redis:6379'

test.each([
    { name: 'no REDIS_URL', url: '', kind: 'MapSharedCache' },
    { name: 'a REDIS_URL', url: 'redis://localhost:1', kind: 'RedisSharedCache' },
    { name: 'a REDIS_URL that cannot be read', url: unreadable, kind: 'RedisSharedCache' },
])('the app with $name starts, whose cache is $kind', async ({ url, kind }) => {
    await setEnv({ REDIS_URL: url, NEXT_RUNTIME: 'nodejs' })
    const { register } = await import('@/instrumentation')

    await register()

    expect(await cacheOfProcess()).toBe(kind)
})

test.each([
    { name: 'no REDIS_URL', url: '', kind: undefined },
    { name: 'a REDIS_URL', url: 'redis://localhost:1', kind: 'RedisSharedCache' },
    { name: 'a REDIS_URL that cannot be read', url: unreadable, kind: 'RedisSharedCache' },
])('the workers with $name run, whose cache is $kind, and stop it when they end', async ({ url, kind }) => {
    expect(await inTickOfWorkers(url, cacheOfProcess)).toBe(kind)
})

test('the workers tell Redis of their writes, and neither ask it nor keep in it', async () => {
    let sent = ''
    // Says yes to everything, which is no answer to what the app asks.
    const redis = createServer(socket => socket.on('data', data => {
        sent += data.toString()
        socket.write('+OK\r\n'.repeat(data.toString().match(/^\*\d+\r$/gm)?.length ?? 0))
    }))
    await new Promise<void>(resolve => redis.listen(0, 'localhost', resolve))
    const address = redis.address()
    if (!address || typeof address === 'string') throw new Error('The server has no port')

    const sentOfRead = await inTickOfWorkers(`redis://localhost:${address.port}`, async () => {
        const { SharedCache, SharedCacheKey } = await import('@/lib/sharedCache')
        const { RedisSharedCache } = await import('@/lib/redisSharedCache')
        const cache = SharedCache.inForce()
        if (!(cache instanceof RedisSharedCache)) throw new Error('The workers have no cache in Redis')
        await cache.whenReady()
        const before = sent
        await cache.remember(new SharedCacheKey('a read of the workers'), () => Promise.resolve(1), {})
        const after = sent
        await cache.tell(new Set(['License']))
        return after.slice(before.length)
    })
    redis.close()

    expect(sentOfRead).toBe('')
    expect(sent).toContain('License')
})

/** What `act` gives in a tick of the workers, once they have ended and stopped their cache. */
async function inTickOfWorkers<Result>(redisUrl: string, act: () => Promise<Result>) {
    await setEnv({ REDIS_URL: redisUrl })
    const { promise: ticked, resolve: tick } = Promise.withResolvers<Result>()
    let stop = () => {}
    const listen = process.on.bind(process)
    jest.spyOn(process, 'on').mockImplementation((event, listener) => {
        if (event !== 'SIGTERM') return listen(event, listener)
        stop = () => listener(event)
        return process
    })
    const worker: Worker = {
        name: 'retryGuards',
        intervalMs: 1,
        tick: async () => {
            tick(await act())
            stop()
        },
    }
    jest.doMock('../../src/workers/definitions', () => ({ workers: { retryGuards: worker } }))
    jest.doMock('fs/promises', () => ({ writeFile: () => Promise.resolve() }))
    // Its write would be told of too, at any time in the tick or after it.
    jest.doMock('../../src/services/status/operations', () => ({
        statusOperations: { internal: { recordWorkerHeartbeat: { internalCall: () => Promise.resolve() } } },
    }))
    jest.replaceProperty(process, 'argv', ['node', 'main.ts'])
    const { SharedCache } = await import('@/lib/sharedCache')

    await import('@/workers/main')

    const result = await ticked
    while (SharedCache.inForce()) await new Promise(resolve => setImmediate(resolve))
    return result
}

async function setEnv(env: Record<string, string>) {
    jest.replaceProperty(process, 'env', { ...process.env, ...env })
    const { default: logger } = await import('@/lib/logger')
    for (const level of ['error', 'warn', 'info'] as const) jest.spyOn(logger, level).mockImplementation(() => logger)
}

async function cacheOfProcess() {
    const { SharedCache } = await import('@/lib/sharedCache')
    return SharedCache.inForce()?.constructor.name
}
