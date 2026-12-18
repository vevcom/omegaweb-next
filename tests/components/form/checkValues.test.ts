import { checkValues, leftBySave } from '@/components/Form/Declared/checkValues'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const schema = z.object({ quote: z.string().min(1, 'Sitatet kan ikke være tomt'), author: z.string().optional() })

describe('checking the values of a declared form', () => {
    test('a field the schema does not know is an issue at that field in development', () => {
        expect(checkValues(schema, { quote: 'Det ordner seg', auhtor: 'Kongen' })).toEqual([
            { path: ['auhtor'], message: expect.stringContaining('auhtor') },
        ])
    })

    test('a field the schema knows and a field with no value are not', () => {
        expect(checkValues(schema, { quote: 'Det ordner seg', author: 'Kongen', auhtor: undefined })).toEqual([])
    })

    test('no field is, when what the schema gives back is not an object with the fields', () => {
        const toText = schema.transform(({ quote }) => quote)

        expect(checkValues(toText, { quote: 'Det ordner seg', author: 'Kongen' })).toEqual([])
    })
})

describe('what a save of the values would leave', () => {
    const accountSchema = z.object({
        account: z.number().nullable().transform(id => id ?? undefined),
        name: z.string(),
    }).partial()

    test('is what the form started from where the schema reads the value as no change', () => {
        expect(leftBySave(accountSchema, { account: null, name: '' }, { account: 5, name: 'Fest' }, ['account', 'name']))
            .toEqual({ account: 5, name: '' })
        expect(leftBySave(accountSchema, { account: 7 }, { account: 5 }, ['account'])).toEqual({ account: 7 })
        expect(leftBySave(accountSchema, { account: null }, { account: null }, ['account'])).toEqual({ account: null })
    })

    test('looks only at the keys it is given', () => {
        expect(leftBySave(accountSchema, { account: null }, { account: 5 }, [])).toEqual({ account: null })
    })
})
