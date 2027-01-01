import { canonicalJson, retryKeys } from '@/lib/retryKey/retryKeys'
import { describe, expect, test } from '@jest/globals'

describe('the keys of acts', () => {
    test('the same input in another order of keys is the same act, and the same text', () => {
        const keys = retryKeys()

        const key = keys.keyFor({ data: { shopId: 1, products: [{ id: 2, quantity: 1 }] }, params: { userId: 3 } })

        expect(keys.keyFor({ params: { userId: 3 }, data: { products: [{ quantity: 1, id: 2 }], shopId: 1 } })).toBe(key)
        expect(canonicalJson({ beta: 1, alpha: { delta: null, gamma: [2, 1] } }, () => ''))
            .toBe('{"alpha":{"delta":null,"gamma":[2,1]},"beta":1}')
    })

    test('other input is a new act, and so is the same input once the act has succeeded', () => {
        const keys = retryKeys()
        const first = keys.keyFor({ products: [{ id: 2, quantity: 1 }] })

        const other = keys.keyFor({ products: [{ id: 2, quantity: 2 }] })
        keys.succeeded()
        const again = keys.keyFor({ products: [{ id: 2, quantity: 2 }] })

        expect(new Set([first, other, again]).size).toBe(3)
    })

    test('the very same files are the same act, and another file of the same name and content is a new one', () => {
        const keys = retryKeys()
        const [file, other] = [new File(['a'], 'a.png'), new File(['a'], 'a.png')]
        const key = keys.keyFor({ files: [file] })

        expect(keys.keyFor({ files: [file] })).toBe(key)
        expect(keys.keyFor({ files: [other] })).not.toBe(key)
    })

    test('what is neither plain data nor a file cannot be keyed, since two of it would be one text', () => {
        expect(() => retryKeys().keyFor({ file: new Blob(['a']) })).toThrow('plain data and files alone')
    })
})
