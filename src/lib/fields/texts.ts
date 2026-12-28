import type { Texts } from '@/lib/languages'

export const texts = {
    required: { nb: 'Må fylles ut', nn: 'Må fyllast ut', en: 'This is required' },
    tooLong: (maximum: number | bigint) => ({
        nb: `Maks lengde er ${maximum} tegn`,
        nn: `Maks lengd er ${maximum} teikn`,
        en: `The maximum length is ${maximum} characters`,
    }),
} satisfies Texts
