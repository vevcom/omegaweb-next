import type { Texts } from '@/lib/languages'

export const texts = {
    noHits: {
        nb: 'Ingen kommende arrangementer matcher søket',
        nn: 'Ingen kommande arrangement passar til søket',
        en: 'No upcoming events match the search',
    },
    noUpcoming: {
        nb: 'Det er for tiden ingen kommende arrangementer',
        nn: 'Det er for tida ingen kommande arrangement',
        en: 'There are no upcoming events at the moment',
    },
    search: { nb: 'Søk etter arrangement', nn: 'Søk etter arrangement', en: 'Search for events' },
    searchArchive: { nb: 'Søk i arkivet', nn: 'Søk i arkivet', en: 'Search the archive' },

    notPublished: ({ company }: { company: boolean }) => ({
        nb: `Arrangementet er ikke publisert. Bare de som administrerer det${company ? ' og bedriftens brukere' : ''} `
            + 'ser det.',
        nn: 'Arrangementet er ikkje publisert. Berre dei som administrerer det'
            + `${company ? ' og brukarane til bedrifta' : ''} ser det.`,
        en: 'The event is not published. Only those who administer it'
            + `${company ? ' and the users of the company' : ''} can see it.`,
    }),
    publishHere: {
        nb: 'Publiser det under Administrer.',
        nn: 'Publiser det under Administrer.',
        en: 'Publish it under Manage.',
    },
    registerAttendance: { nb: 'Registrer oppmøte', nn: 'Registrer oppmøte', en: 'Register attendance' },
    attendanceOf: (event: string) => ({
        nb: `Oppmøte for ${event}`,
        nn: `Oppmøte for ${event}`,
        en: `Attendance at ${event}`,
    }),
    slotsOf: (variant: string) => ({
        nb: `Tidsluker, ${variant}`,
        nn: `Tidsluker, ${variant}`,
        en: `Time slots, ${variant}`,
    }),

    timeAndPlace: { nb: 'Tid og sted', nn: 'Tid og stad', en: 'Time and place' },
    noTime: { nb: 'Tiden er ikke satt', nn: 'Tida er ikkje sett', en: 'The time is not set' },
    presentationSeatRequired: {
        nb: 'Du må ha plass på presentasjonen for å melde deg på, ikke bare stå på ventelisten. '
            + 'Det sjekkes når du melder deg på, og når du får plass fra ventelisten.',
        nn: 'Du må ha plass på presentasjonen for å melde deg på, ikkje berre stå på ventelista. '
            + 'Det blir sjekka når du melder deg på, og når du får plass frå ventelista.',
        en: 'You need a place at the presentation to register, and being on its waiting list is not enough. '
            + 'This is checked when you register, and when you get a place from the waiting list.',
    },
    mapToEvent: { nb: 'Kart til arrangementet', nn: 'Kart til arrangementet', en: 'Map to the event' },
    findUsHere: { nb: 'Her finner du oss', nn: 'Her finn du oss', en: 'Find us here' },

    noRegistration: {
        nb: 'Dette arrangementet tar ikke påmelding.',
        nn: 'Dette arrangementet tek ikkje påmelding.',
        en: 'This event does not take registrations.',
    },
    noPlacesYet: {
        nb: 'Varianten har ingen plasser ennå.',
        nn: 'Varianten har ingen plassar enno.',
        en: 'The variant has no places yet.',
    },
    registrationStart: { nb: 'Påmeldingsstart', nn: 'Påmeldingsstart', en: 'Registration opens' },
    registrationEnd: { nb: 'Påmeldingsslutt', nn: 'Påmeldingsslutt', en: 'Registration closes' },
    binding: { nb: 'Påmeldingen er bindende', nn: 'Påmeldinga er bindande', en: 'The registration is binding' },
    bindingOncePlaced: {
        nb: 'Påmeldingen er bindende fra du får plass',
        nn: 'Påmeldinga er bindande frå du får plass',
        en: 'The registration is binding once you get a place',
    },
    seating: { nb: 'Bordplassering', nn: 'Bordplassering', en: 'Seating' },
    notifications: { nb: 'Varslinger', nn: 'Varslingar', en: 'Notifications' },
} satisfies Texts
