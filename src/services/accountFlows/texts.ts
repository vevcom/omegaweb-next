import type { Texts } from '@/lib/languages'

export const texts = {
    resetLinkInvalid: {
        nb: 'Lenken for å nullstille passordet er ugyldig',
        nn: 'Lenkja for å nullstille passordet er ugyldig',
        en: 'The link for resetting the password is invalid',
    },
    passwordAlreadyChanged: {
        nb: 'Passordet er allerede endret',
        nn: 'Passordet er allereie endra',
        en: 'The password has already been changed',
    },
    sentToFormerEmail: {
        nb: 'Lenken ble sendt til en e-postadresse kontoen ikke lenger har',
        nn: 'Lenkja vart send til ei e-postadresse kontoen ikkje lenger har',
        en: 'The link was sent to an email address the account no longer has',
    },
    linkLacksInformation: {
        nb: 'Lenken mangler påkrevd informasjon',
        nn: 'Lenkja manglar påkravd informasjon',
        en: 'The link lacks required information',
    },
} satisfies Texts
