import { changedInEachLanguage, isSameText, joinTexts, textPicker } from '@/lib/languages'
import { describe, expect, test } from '@jest/globals'
import { createElement } from 'react'
import type { LanguageText } from '@/lib/languages'

describe('a text in a language', () => {
    test('is bokmål where the text is not written in it, also for one that is a plain string', () => {
        const text = { nb: 'Lagre', en: 'Save' }

        expect(textPicker('en')(text)).toBe('Save')
        expect(textPicker('nn')(text)).toBe('Lagre')
        expect(textPicker('en')('Lagre')).toBe('Lagre')
    })

    test('is told from what else React shows, which is given back as it is', () => {
        const pickText = textPicker('en')
        const element = createElement('i')

        for (const node of [element, [element], null, undefined, 3]) expect(pickText(node)).toBe(node)
        expect(pickText({ nb: 'Lagre', en: 'Save' })).toBe('Save')
    })

    test('is changed in each language it is written in, and left out of the others', () => {
        const quoted = (text: LanguageText) => changedInEachLanguage(text, written => `«${written}»`)

        expect(quoted({ nb: 'Lagre', en: 'Save' })).toEqual({ nb: '«Lagre»', en: '«Save»' })
        expect(quoted('Lagre')).toBe('«Lagre»')
    })

    test('is joined with others in the languages they are all written in', () => {
        const or = { nb: ' eller ', en: ' or ' }
        const [tea, coffee] = [{ nb: 'te', nn: 'te', en: 'tea' }, { nb: 'kaffe', en: 'coffee' }]

        expect(joinTexts([tea, coffee], or)).toEqual({ nb: 'te eller kaffe', en: 'tea or coffee' })
        expect(joinTexts([tea, 'brus'], or)).toBe('te eller brus')
        expect(joinTexts([tea], or)).toEqual(tea)
    })

    test('is the same as another when every reader is told the same', () => {
        expect(isSameText({ nb: 'Lagre' }, 'Lagre')).toBe(true)
        expect(isSameText({ nb: 'Lagre', en: 'Save' }, { en: 'Save', nb: 'Lagre' })).toBe(true)
        expect(isSameText({ nb: 'Lagre', en: 'Save' }, 'Lagre')).toBe(false)
    })

    test('cannot be written without bokmål, nor in a language the site does not have', () => {
        // @ts-expect-error -- bokmål is required
        const withoutBokmal: LanguageText = { en: 'Save' }
        // @ts-expect-error -- Danish is none of the languages
        const inDanish: LanguageText = { nb: 'Lagre', da: 'Gem' }

        // @ts-expect-error -- it is not taken for something else React shows either
        const pickedWithoutBokmal = textPicker('en')({ en: 'Save' })

        expect([withoutBokmal, inDanish, pickedWithoutBokmal]).toHaveLength(3)
    })
})
