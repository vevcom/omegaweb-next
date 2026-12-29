import type { Texts } from '@/lib/languages'

export const texts = {
    verifyEmailLinkSpent: {
        nb: 'Lenken er allerede brukt eller utdatert. Be om en ny e-post fra registreringssiden.',
        nn: 'Lenkja er allereie brukt eller utdatert. Be om ein ny e-post frå registreringssida.',
        en: 'The link is already used or out of date. Ask for a new email from the registration page.',
    },
    emailTaken: {
        nb: 'E-postadressen tilhører allerede en annen bruker. Hadde du bruker på gamle Omegaveven med denne ' +
            'adressen, velg «Koble til eksisterende bruker» på registreringssiden.',
        nn: 'E-postadressa høyrer allereie til ein annan brukar. Hadde du brukar på gamle Omegaveven med denne ' +
            'adressa, vel «Kople til ein eksisterande brukar» på registreringssida.',
        en: 'The email address already belongs to another user. If you had a user on the old Omegaveven with this ' +
            'address, choose "Link to an existing user" on the registration page.',
    },
    onlyNewFeideLoginLinks: {
        nb: 'Bare en ny Feide-innlogging som ikke har fullført registreringen kan kobles til en gammel bruker.',
        nn: 'Berre ei ny Feide-innlogging som ikkje har fullført registreringa, kan koplast til ein gammal brukar.',
        en: 'Only a new Feide login that has not completed the registration can be linked to an old user.',
    },
    cannotMoveToSameUser: {
        nb: 'Kan ikke flytte en Feide-konto til brukeren den allerede er på.',
        nn: 'Kan ikkje flytte ein Feide-konto til brukaren han allereie er på.',
        en: 'A Feide account cannot be moved to the user it is already on.',
    },
    noFeideAccount: {
        nb: 'Brukeren har ingen Feide-konto å flytte.',
        nn: 'Brukaren har ingen Feide-konto å flytte.',
        en: 'The user has no Feide account to move.',
    },
    feideAccountGone: {
        nb: 'Brukeren har ikke lenger denne Feide-kontoen.',
        nn: 'Brukaren har ikkje lenger denne Feide-kontoen.',
        en: 'The user no longer has this Feide account.',
    },
    onlyFromFeideMadeUser: {
        nb: 'Feide-kontoen kan bare flyttes fra en bruker som ble opprettet ved Feide-innloggingen.',
        nn: 'Feide-kontoen kan berre flyttast frå ein brukar som vart oppretta ved Feide-innlogginga.',
        en: 'The Feide account can only be moved from a user that was created by the Feide login.',
    },
    onlyFromUnregisteredUser: {
        nb: 'Feide-kontoen kan bare flyttes fra en bruker som ikke har fullført registreringen.',
        nn: 'Feide-kontoen kan berre flyttast frå ein brukar som ikkje har fullført registreringa.',
        en: 'The Feide account can only be moved from a user that has not completed the registration.',
    },
    targetAlreadyLinked: {
        nb: 'Målbrukeren er allerede koblet til en innlogging.',
        nn: 'Målbrukaren er allereie kopla til ei innlogging.',
        en: 'The target user is already linked to a login.',
    },
} satisfies Texts
