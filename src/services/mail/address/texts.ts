import type { Texts } from '@/lib/languages'

export const texts = {
    localPartRequired: {
        nb: 'Skriv inn det som skal stå foran @',
        nn: 'Skriv inn det som skal stå framfor @',
        en: 'Enter what comes before the @',
    },
    localPartTooLong: (maximum: number) => ({
        nb: `Maks ${maximum} tegn foran @`,
        nn: `Maks ${maximum} teikn framfor @`,
        en: `At most ${maximum} characters before the @`,
    }),
    localPartCharacters: {
        nb: 'Bare bokstaver, tall og . _ + - mellom dem',
        nn: 'Berre bokstavar, tal og . _ + - mellom dei',
        en: 'Only letters, digits and . _ + - between them',
    },
    invalidDomain: (validDomains: string[]) => ({
        nb: `Domenet er ugyldig. Gyldige domener er: ${validDomains.join(', ')}`,
        nn: `Domenet er ugyldig. Gyldige domene er: ${validDomains.join(', ')}`,
        en: `The domain is invalid. Valid domains are: ${validDomains.join(', ')}`,
    }),
    takenByAlias: (address: string) => ({
        nb: `${address} er allerede i bruk av et alias.`,
        nn: `${address} er allereie i bruk av eit alias.`,
        en: `${address} is already in use by an alias.`,
    }),
    takenByUser: (address: string) => ({
        nb: `${address} er allerede i bruk av en bruker.`,
        nn: `${address} er allereie i bruk av ein brukar.`,
        en: `${address} is already in use by a user.`,
    }),
} satisfies Texts
