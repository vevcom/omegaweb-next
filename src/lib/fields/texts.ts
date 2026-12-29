import type { Texts } from '@/lib/languages'

export const texts = {
    required: { nb: 'Må fylles ut', nn: 'Må fyllast ut', en: 'This is required' },
    invalidEmail: { nb: 'Ugyldig e-postadresse', nn: 'Ugyldig e-postadresse', en: 'Invalid email address' },
    tooShort: (minimum: number | bigint) => ({
        nb: `Minimum lengde er ${minimum} tegn`,
        nn: `Minimum lengd er ${minimum} teikn`,
        en: `The minimum length is ${minimum} characters`,
    }),
    tooLong: (maximum: number | bigint) => ({
        nb: `Maks lengde er ${maximum} tegn`,
        nn: `Maks lengd er ${maximum} teikn`,
        en: `The maximum length is ${maximum} characters`,
    }),
} satisfies Texts
