import { renderFor } from 'tests/app/serverRender'
import { LocalCache, LocalCacheKey } from '@/lib/localCache'
import { describe, expect, jest, test } from '@jest/globals'
import { createElement } from 'react'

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
})

/** One render of a component that asks as it renders. */
function inRender(asks: () => Promise<void>) {
    return renderFor(null, createElement(async () => {
        await asks()
        return null
    }))
}
