import type { Texts } from '@/lib/languages'

export const texts = {
    canRegister: { nb: 'kan melde seg på', nn: 'kan melde seg på', en: 'can register' },
    everyoneLoggedIn: { nb: 'Alle som er logget inn', nn: 'Alle som er logga inn', en: 'Everyone who is signed in' },
    canAdministrate: {
        nb: 'kan administrere arrangementet',
        nn: 'kan administrere arrangementet',
        en: 'can administer the event',
    },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    create: { nb: 'Lag', nn: 'Lag', en: 'Create' },

    newEvent: { nb: 'Nytt arrangement', nn: 'Nytt arrangement', en: 'New event' },
    createDraft: { nb: 'Opprett utkast', nn: 'Opprett utkast', en: 'Create draft' },
    kind: { nb: 'Type', nn: 'Type', en: 'Type' },
    hostedBy: { nb: 'Arrangeres av', nn: 'Arrangert av', en: 'Organised by' },
    noCommittee: { nb: 'Ingen komité', nn: 'Ingen komité', en: 'No committee' },

    tags: { nb: 'Tagger', nn: 'Taggar', en: 'Tags' },
    description: { nb: 'Beskrivelse', nn: 'Beskriving', en: 'Description' },
    colour: { nb: 'Farge', nn: 'Farge', en: 'Colour' },
} satisfies Texts
