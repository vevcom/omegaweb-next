import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const variants = z.array(z.object({
    name: z.string().min(1, 'Varianten må ha et navn'),
    opens: z.date(),
    places: z.number().optional().refine(places => places !== undefined, 'Antall plasser må fylles ut'),
}))

describe('whether a value has the type a schema takes', () => {
    test('holds for a value that breaks only the rules of the schema', () => {
        expect(hasShapeOf(variants, [{ name: '', opens: new Date(NaN) }])).toBe(true)
    })

    test('does not hold for a value of another type, however deep', () => {
        expect(hasShapeOf(variants, [{ name: 'VIP', opens: '2027-01-15T17:00' }])).toBe(false)
        expect(hasShapeOf(variants, { name: 'VIP' })).toBe(false)
        expect(hasShapeOf(variants, undefined)).toBe(false)
    })
})
