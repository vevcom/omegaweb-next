/** The languages a text can be written in, by the codes browsers and `<html lang>` use. The first is the default. */
export const languages = ['nb', 'nn', 'en'] as const

export type Language = typeof languages[number]

export const defaultLanguage = languages[0]

/** A text in the default language, and in those of the others it is written in. A plain string is in the default alone. */
export type LanguageText = string | (Record<typeof defaultLanguage, string> & Partial<Record<Language, string>>)

/** Gives a text in the language of the one who reads. */
export type PickText = (text: LanguageText) => string

/** Picks the text in the language, or in the default one where it is not written in that. */
export function textPicker(language: Language): PickText {
    return text => (typeof text === 'string' ? text : text[language] ?? text[defaultLanguage])
}
