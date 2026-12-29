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

    openInGoogleMaps: { nb: 'Åpne i Google Maps', nn: 'Opne i Google Maps', en: 'Open in Google Maps' },

    places: { nb: 'Plasser', nn: 'Plassar', en: 'Places' },
    placesTaken: ({ taken, places }: { taken: number, places: number }) => ({
        nb: `${taken} av ${places} ${places === 1 ? 'plass' : 'plasser'} er tatt`,
        nn: `${taken} av ${places} ${places === 1 ? 'plass er teken' : 'plassar er tekne'}`,
        en: `${taken} of ${places} ${places === 1 ? 'place is' : 'places are'} taken`,
    }),
    howQuotasFill: {
        nb: 'Kvotene fylles ovenfra: du får plass i den første du kan melde deg på som har ledig.',
        nn: 'Kvotane blir fylte ovanfrå: du får plass i den første du kan melde deg på som har ledig.',
        en: 'The quotas are filled from the top: you get a place in the first one open to you that has room.',
    },
    filledFirst: { nb: 'Fylles først', nn: 'Blir fylt først', en: 'Filled first' },
    openForYou: { nb: 'Åpen for deg', nn: 'Open for deg', en: 'Open to you' },
    notForYou: { nb: 'Ikke for deg', nn: 'Ikkje for deg', en: 'Not open to you' },

    schedule: { nb: 'Timeplan', nn: 'Timeplan', en: 'Schedule' },
    scheduleOf: (variant: string) => ({
        nb: `Timeplan, ${variant}`,
        nn: `Timeplan, ${variant}`,
        en: `Schedule, ${variant}`,
    }),
    noSlotRegistration: {
        nb: 'Arrangementet har ingen påmelding til tidsluker ennå.',
        nn: 'Arrangementet har inga påmelding til tidsluker enno.',
        en: 'The event has no registration for time slots yet.',
    },
    noSlots: {
        nb: 'Varianten har ingen tidsluker ennå.',
        nn: 'Varianten har ingen tidsluker enno.',
        en: 'The variant has no time slots yet.',
    },
    nobodyRegistered: {
        nb: 'Ingen har meldt seg på ennå.',
        nn: 'Ingen har meldt seg på enno.',
        en: 'No one has registered yet.',
    },
    free: { nb: 'Ledig', nn: 'Ledig', en: 'Free' },
    onWaitingList: { nb: 'På venteliste', nn: 'På venteliste', en: 'On the waiting list' },
} satisfies Texts
