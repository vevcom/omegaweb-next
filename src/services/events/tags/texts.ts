import type { Texts } from '@/lib/languages'

export const texts = {
    nameTooShort: {
        nb: 'Navn må ha minst 3 tegn',
        nn: 'Namnet må ha minst 3 teikn',
        en: 'The name must have at least 3 characters',
    },
    nameTooLong: {
        nb: 'Navn kan ha maks 30 tegn',
        nn: 'Namnet kan ha maks 30 teikn',
        en: 'The name can have at most 30 characters',
    },
    descriptionTooLong: {
        nb: 'Beskrivelse kan ha maks 200 tegn',
        nn: 'Beskrivinga kan ha maks 200 teikn',
        en: 'The description can have at most 200 characters',
    },
} satisfies Texts
