import { vCardOf } from '@/lib/vCard'
import { describe, expect, test } from '@jest/globals'

const kari = { firstname: 'Kari', lastname: 'Nordmann', email: 'kari@omega.ntnu.no' }

describe('a vCard', () => {
    test('holds the name and the email, and no line of a phone number', () => {
        expect(vCardOf(kari)).toBe([
            'BEGIN:VCARD',
            'VERSION:3.0',
            'N:Nordmann;Kari;;;',
            'FN:Kari Nordmann',
            'EMAIL;TYPE=INTERNET:kari@omega.ntnu.no',
            'END:VCARD',
            '',
        ].join('\r\n'))
    })

    test.each([
        ['a comma', 'Nordmann, jr.', 'Nordmann\\, jr.'],
        ['a semicolon', 'Nord;mann', 'Nord\\;mann'],
        ['a backslash', 'Nord\\mann', 'Nord\\\\mann'],
        ['a line break', 'Nord\r\nTEL:113\nmann', 'Nord\\nTEL:113\\nmann'],
        ['Norwegian letters', 'Ærøskjøbing Å', 'Ærøskjøbing Å'],
    ])('holds a name with %s as one value', (_, lastname, written) => {
        const [, , structured, shown] = vCardOf({ ...kari, lastname }).split('\r\n')
        expect([structured, shown]).toEqual([`N:${written};Kari;;;`, `FN:Kari ${written}`])
    })

    test('folds a line past 75 bytes, and cuts no character in two', () => {
        const lastname = `a${'æøå😀'.repeat(20)}`
        const card = vCardOf({ ...kari, lastname })
        const lines = card.split('\r\n')
        expect(lines.length).toBeGreaterThan(8)
        lines.forEach(line => expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75))
        expect(card).not.toContain('\uFFFD')
        expect(card.replaceAll('\r\n ', '')).toContain(`\r\nFN:Kari ${lastname}\r\n`)
    })
})
