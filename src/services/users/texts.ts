import type { Texts } from '@/lib/languages'

export const texts = {
    mustAcceptTerms: {
        nb: 'Du må godta vilkårene for å bruke siden.',
        nn: 'Du må godta vilkåra for å bruke sida.',
        en: 'You must accept the terms to use the site.',
    },
    passwordTooShort: {
        nb: 'Passordet må ha minst 12 tegn, en stor og en liten bokstav, et tall, en rune, to emojier, ' +
            'en musikknote, en magisk sopp og en dråpe smørekopp-blod (avsky).',
        nn: 'Passordet må ha minst 12 teikn, ein stor og ein liten bokstav, eit tal, ei rune, to emojiar, ' +
            'ein musikknote, ein magisk sopp og ein drope smørekopp-blod (avsky).',
        en: 'The password must have at least 12 characters, one upper case and one lower case letter, a number, a rune, ' +
            'two emojis, a musical note, a magic mushroom and a drop of smørekopp blood (disgust).',
    },
    passwordsMustMatch: {
        nb: 'Passordene må være like',
        nn: 'Passorda må vere like',
        en: 'The passwords must be the same',
    },
    mobileDigitsOnly: {
        nb: 'Skriv kun tall, uten mellomrom.',
        nn: 'Skriv berre tal, utan mellomrom.',
        en: 'Enter digits only, without spaces.',
    },
    tooManyGroupsInFilter: {
        nb: 'For mange grupper i filteret',
        nn: 'For mange grupper i filteret',
        en: 'Too many groups in the filter',
    },
    wrongPassword: { nb: 'Feil passord.', nn: 'Feil passord.', en: 'Wrong password.' },
    alreadyRegistered: {
        nb: 'Brukeren er allerede registrert.',
        nn: 'Brukaren er allereie registrert.',
        en: 'The user is already registered.',
    },
    confirmEmailFirst: {
        nb: 'Du må bekrefte e-posten din før du kan registrere deg.',
        nn: 'Du må stadfeste e-posten din før du kan registrere deg.',
        en: 'You must confirm your email before you can register.',
    },
} satisfies Texts
