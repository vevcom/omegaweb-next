import type { ReactNode } from 'react'

/** The languages a text can be written in, by the codes browsers and `<html lang>` use. The first is the default. */
export const languages = ['nb', 'nn', 'en'] as const

export type Language = typeof languages[number]

export const defaultLanguage = languages[0]

/** Each language by its own name for itself, which one who does not read the others looks for. */
const languageNames: Record<Language, string> = {
    nb: 'Bokmål',
    nn: 'Nynorsk',
    en: 'English',
}

export const languageOptions = languages.map(language => ({ value: language, label: languageNames[language] }))

/** The cookie that holds the language chosen in a browser, by its code alone. */
export const languageCookie = 'language'

/** A text in the default language, and in those of the others it is written in. */
export type WrittenText = Record<typeof defaultLanguage, string> & Partial<Record<Language, string>>

/** A text, where a plain string is in the default language alone. */
export type LanguageText = string | WrittenText

/** What a button and the like show: a text, or anything else React shows. */
export type LanguageNode = LanguageText | ReactNode

/** The props of an element, where the texts it shows may be in several languages. */
export type WithLanguageTexts<Props> = Omit<Props, 'children' | 'title' | 'aria-label'> & {
    children?: LanguageNode,
    title?: LanguageText,
    'aria-label'?: LanguageText,
}

/** The texts of a component or a page, where one with a value in it is a function that gives the text. */
export type Texts = Record<string, LanguageText | ((...values: never[]) => LanguageText)>

/** Gives a text in the language of the one who reads, and what is no text as it is. */
export type PickText = ReturnType<typeof textPicker>

/** Picks the text in the language, or in the default one where it is not written in that. */
export function textPicker(language: Language) {
    return pickText

    function pickText(text: LanguageText): string
    function pickText(text: LanguageText | undefined): string | undefined
    function pickText(node: LanguageNode): ReactNode
    function pickText(node: LanguageNode) {
        return isWrittenInLanguages(node) ? node[language] ?? node[defaultLanguage] : node
    }
}

/** For what has no reader with a language: the API, the protocols of others and a line in a log. */
export const pickDefaultText = textPicker(defaultLanguage)

/** The text with the same change made to it in each language it is written in. */
export function changedInEachLanguage(text: LanguageText, change: (written: string) => string): LanguageText {
    if (!isWrittenInLanguages(text)) return change(text)
    return languages.reduce((changed, language) => {
        const written = text[language]
        return written === undefined ? changed : { ...changed, [language]: change(written) }
    }, text)
}

/** The texts as one, in the languages all of them are written in, so that it is never in two at once. */
export function joinTexts(texts: LanguageText[], separator: LanguageText): LanguageText {
    const joinedIn = (language: Language) => texts
        .map(text => textPicker(language)(text))
        .join(textPicker(language)(separator))
    if (!texts.every(isWrittenInLanguages)) return joinedIn(defaultLanguage)
    return languages
        .filter(language => texts.every(text => text[language] !== undefined))
        .reduce((joined, language) => ({ ...joined, [language]: joinedIn(language) }), { nb: joinedIn(defaultLanguage) })
}

/** Whether two texts read the same in every language. */
export function isSameText(one: LanguageText, other: LanguageText): boolean {
    return languages.map(textPicker).every(pickText => pickText(one) === pickText(other))
}

/** Whether a value is a text written as an object, and not a plain string or anything else. */
export function isWrittenInLanguages(value: unknown): value is WrittenText {
    return typeof value === 'object' && value !== null && defaultLanguage in value
}

/** Whether a value from outside the code, such as a cookie or a column, is one of the languages. */
export function isLanguage(value: unknown): value is Language {
    return languages.some(language => language === value)
}
