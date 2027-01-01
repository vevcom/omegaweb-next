import { idFromText } from '@/lib/fields/id'
import { Zpn } from '@/lib/fields/zpn'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { describe, expect, test } from '@jest/globals'

const LARGEST = 2147483647

describe('an id', () => {
    test.each([1, 12, LARGEST])('may be %d, as a number and as a text', id => {
        expect(Zpn.id().parse(id)).toBe(id)
        expect(idFromText(String(id))).toBe(id)
        expect(QueryParams.userId.decode({ 'user-id': String(id) })).toBe(id)
    })

    test.each([LARGEST + 1, 999999999999, 1e20, -1, 0, 1.5, NaN, Infinity])('is not the number %d', number => {
        expect(Zpn.id().safeParse(number).success).toBe(false)
    })

    test.each([
        '2147483648', '999999999999', '99999999999999999999', '-1', '0', '1.5', '1e3', '0x10', ' 12 ', '１２', '12abc', '',
    ])('is not the text \'%s\'', text => {
        expect(idFromText(text)).toBeNull()
        expect(QueryParams.userId.decode({ 'user-id': text })).toBeNull()
    })
})
