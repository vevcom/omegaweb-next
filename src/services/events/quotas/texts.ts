import type { Texts } from '@/lib/languages'

export const texts = {
    nameMissing: { nb: 'Kvoten må ha et navn', nn: 'Kvoten må ha eit namn', en: 'The quota must have a name' },
    nameTooLong: {
        nb: 'Navnet kan ha maks 50 tegn',
        nn: 'Namnet kan ha maks 50 teikn',
        en: 'The name can have at most 50 characters',
    },
    placesNotNumber: {
        nb: 'Antall plasser må være et tall',
        nn: 'Talet på plassar må vere eit tal',
        en: 'The number of places must be a number',
    },
    placesNotWhole: {
        nb: 'Antall plasser må være et helt tall',
        nn: 'Talet på plassar må vere eit heilt tal',
        en: 'The number of places must be a whole number',
    },
    placesNegative: {
        nb: 'Antall plasser kan ikke være negativt',
        nn: 'Talet på plassar kan ikkje vere negativt',
        en: 'The number of places cannot be negative',
    },
    placesMissing: {
        nb: 'Antall plasser må fylles ut',
        nn: 'Talet på plassar må fyllast ut',
        en: 'The number of places must be filled in',
    },

    hasRegistrants: {
        nb: 'Kvoten har påmeldte. Flytt eller meld av dem før du fjerner den.',
        nn: 'Kvoten har påmelde. Flytt eller meld av dei før du fjernar han.',
        en: 'People are registered in the quota. Move or deregister them before you remove it.',
    },
    orderIncomplete: {
        nb: 'Rekkefølgen må nevne hver kvote i varianten én gang.',
        nn: 'Rekkjefølgja må nemne kvar kvote i varianten éin gong.',
        en: 'The order must name each quota of the variant once.',
    },
} satisfies Texts
