import type { Texts } from '@/lib/languages'

export const texts = {
    startRequired: { nb: 'Start må fylles ut', nn: 'Start må fyllast ut', en: 'Start is required' },
    endRequired: { nb: 'Slutt må fylles ut', nn: 'Slutt må fyllast ut', en: 'End is required' },
    endsBeforeStart: {
        nb: 'Frysperioden må slutte etter at den starter.',
        nn: 'Frysperioden må slutte etter at han startar.',
        en: 'The freeze period must end after it starts.',
    },
    reasonTooLong: {
        nb: 'Begrunnelse kan ha maks 200 tegn',
        nn: 'Grunngivinga kan ha maks 200 teikn',
        en: 'The reason can have at most 200 characters',
    },
} satisfies Texts
