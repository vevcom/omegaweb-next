import type { Texts } from '@/lib/languages'

export const texts = {
    valueNotPositive: {
        nb: 'Verdi må være et positivt heltall',
        nn: 'Verdi må vere eit positivt heiltal',
        en: 'The value must be a positive whole number',
    },
    valueTooHigh: {
        nb: 'Verdi kan ikke være større enn 100',
        nn: 'Verdi kan ikkje vere større enn 100',
        en: 'The value cannot be higher than 100',
    },
} satisfies Texts
