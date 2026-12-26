import { inRender } from 'tests/app/serverRender'
import { LocalCache, LocalCacheKey } from '@/lib/localCache'
import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, jest, test } from '@jest/globals'

describe('what a render remembers', () => {
    test('is another answer for another key', async () => {
        const [one, two] = [new LocalCacheKey<string>(), new LocalCacheKey<string>()]
        const read = jest.fn((answer: string) => Promise.resolve(answer))
        const ask = (key: LocalCacheKey<string>, answer: string) => LocalCache.forRender().remember(key, () => read(answer))

        await inRender(async () => {
            expect(await Promise.all([ask(one, 'one'), ask(two, 'two')])).toEqual(['one', 'two'])
            expect(await ask(one, 'one, read again')).toBe('one')
        })

        expect(read).toHaveBeenCalledTimes(2)
    })

    test('is a failed read for the rest of the render, and is read again by the next', async () => {
        const key = new LocalCacheKey<number>()
        const read = jest.fn<() => Promise<number>>()
            .mockRejectedValueOnce(new Error('The database is away'))
            .mockResolvedValue(1)
        const ask = () => LocalCache.forRender().remember(key, read)

        await inRender(async () => {
            await expect(ask()).rejects.toThrow('The database is away')
            await expect(ask()).rejects.toThrow('The database is away')
        })
        expect(read).toHaveBeenCalledTimes(1)

        await inRender(async () => {
            expect(await ask()).toBe(1)
        })
        expect(read).toHaveBeenCalledTimes(2)
    })

    test('is one answer for each thing asked of a key, told apart by value', async () => {
        const key = new LocalCacheKey<string>()
        const read = jest.fn((answer: string) => Promise.resolve(answer))
        const ask = (asked: unknown, answer: string) => LocalCache.forRender().remember(key, () => read(answer), asked)

        await inRender(async () => {
            expect(await ask({ ids: [1, 2], from: new Date(5) }, 'one')).toBe('one')
            expect(await ask({ from: new Date(5), ids: [1, 2] }, 'one, read again')).toBe('one')
            expect(await ask({ ids: [2, 1], from: new Date(5) }, 'another order')).toBe('another order')
            expect(await ask({ ids: [1, 2], from: new Date(6) }, 'another date')).toBe('another date')
            expect(await ask({ ids: ['1', '2'], from: new Date(5) }, 'other types')).toBe('other types')
        })
    })

    test('is forgotten when something may have written, also by failing, unless its key outlives writes', async () => {
        const [forgotten, kept] = [new LocalCacheKey<number>(), new LocalCacheKey<number>({ outlivesWrites: true })]
        let reads = 0
        const ask = (key: LocalCacheKey<number>) => LocalCache.forRender().remember(key, () => Promise.resolve(++reads))

        await inRender(() => LocalCache.forRender().during(async () => {
            expect([await ask(forgotten), await ask(kept)]).toEqual([1, 2])
            await LocalCache.aroundWrite(() => Promise.resolve())
            expect([await ask(forgotten), await ask(kept)]).toEqual([3, 2])
            await expect(LocalCache.aroundWrite(() => Promise.reject(new Error('Refused')))).rejects.toThrow('Refused')
            expect([await ask(forgotten), await ask(kept)]).toEqual([4, 2])
        }))
    })

    test('is forgotten by all of the render, and no other, when one part writes a table it was read from', async () => {
        const [quotes, licenses] = [new LocalCacheKey<number>(), new LocalCacheKey<number>()]
        const session = new LocalCacheKey<number>({ outlivesWrites: true })
        const readQuotes = jest.fn(async () => await prisma.omegaQuote.count())
        const readLicenses = jest.fn(async () => await prisma.license.count())
        const readSession = jest.fn(async () => await prisma.omegaQuote.count())
        const askAll = async () => {
            await LocalCache.forRender().remember(quotes, readQuotes)
            await LocalCache.forRender().remember(licenses, readLicenses)
            await LocalCache.forRender().remember(session, readSession)
        }
        const { promise: written, resolve: write } = Promise.withResolvers<void>()

        await Promise.all([
            inRender(async () => {
                await askAll()
                await LocalCache.forRender().during(async () => {
                    await prisma.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
                })
                await askAll()
                write()
            }),
            inRender(async () => {
                await askAll()
                await written
                await askAll()
            }),
        ])

        expect([readQuotes, readLicenses, readSession].map(({ mock }) => mock.calls.length)).toEqual([3, 2, 2])
    })
})

test('a cache is in force for what is called during it, and for nothing after, nor for what writes', async () => {
    const cache = LocalCache.forRender()

    await cache.during(async () => {
        await Promise.resolve()
        expect(LocalCache.inForce()).toBe(cache)
        await expect(LocalCache.aroundWrite(() => Promise.resolve(LocalCache.inForce()))).resolves.toBeUndefined()
        expect(LocalCache.inForce()).toBe(cache)
    })
    expect(LocalCache.inForce()).toBeUndefined()
})

test('is told of a write in every copy of the module, as each runtime has and next dev loads anew', async () => {
    const react = jest.requireMock('react')
    jest.resetModules()
    jest.doMock('react', () => react)
    const copy = await import('@/lib/localCache')
    expect(copy.LocalCache).not.toBe(LocalCache)

    for (const { LocalCache: Cache, LocalCacheKey: Key } of [{ LocalCache, LocalCacheKey }, copy]) {
        const key = new Key<number>()
        const readQuotes = jest.fn(async () => await prisma.omegaQuote.count())
        const ask = () => Cache.forRender().remember(key, readQuotes)

        await inRender(() => Cache.forRender().during(async () => {
            await ask()
            await ask()
            await prisma.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
            await ask()
        }))

        expect(readQuotes).toHaveBeenCalledTimes(2)
    }
})
