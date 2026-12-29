import { textPicker } from '@/lib/languages'
import { describe, expect, test } from '@jest/globals'
import type { LanguageText } from '@/lib/languages'

describe('a text in a language', () => {
    test('is bokmål where the text is not written in it, also for one that is a plain string', () => {
        const text = { nb: 'Lagre', en: 'Save' }

        expect(textPicker('en')(text)).toBe('Save')
        expect(textPicker('nn')(text)).toBe('Lagre')
        expect(textPicker('en')('Lagre')).toBe('Lagre')
    })

    test('cannot be written without bokmål, nor in a language the site does not have', () => {
        // @ts-expect-error -- bokmål is required
        const withoutBokmal: LanguageText = { en: 'Save' }
        // @ts-expect-error -- Danish is none of the languages
        const inDanish: LanguageText = { nb: 'Lagre', da: 'Gem' }

        expect([withoutBokmal, inDanish]).toHaveLength(2)
    })
})
