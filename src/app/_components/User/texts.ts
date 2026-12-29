import type { Texts } from '@/lib/languages'

export const texts = {
    bio: { nb: 'Bio:', nn: 'Bio:', en: 'Bio:' },
    studies: { nb: 'Studier:', nn: 'Studium:', en: 'Studies:' },
    class: { nb: 'Klasse:', nn: 'Klasse:', en: 'Year:' },
    noClass: { nb: 'Ingen klasse', nn: 'Ingen klasse', en: 'No year' },
    noMembershipTitle: { nb: 'Kunne ikke finne tittel', nn: 'Kunne ikkje finne tittel', en: 'Could not find a title' },

    email: { nb: 'E-post', nn: 'E-post', en: 'Email' },
    username: { nb: 'Brukernavn', nn: 'Brukarnamn', en: 'Username' },
    firstname: { nb: 'Fornavn', nn: 'Førenamn', en: 'First name' },
    lastname: { nb: 'Etternavn', nn: 'Etternamn', en: 'Last name' },
    newUserGetsEmail: {
        nb: 'Når en bruker opprettes, får brukeren tilsendt en e-post med en lenke for å fullføre registreringen.',
        nn: 'Når ein brukar blir oppretta, får brukaren tilsendt ein e-post med ei lenkje for å fullføre registreringa.',
        en: 'When a user is created, they are sent an email with a link to complete the registration.',
    },
} satisfies Texts
