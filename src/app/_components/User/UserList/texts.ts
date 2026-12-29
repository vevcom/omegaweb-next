import type { Texts } from '@/lib/languages'

export const texts = {
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    username: { nb: 'Brukernavn', nn: 'Brukarnamn', en: 'Username' },
    studies: { nb: 'Studie', nn: 'Studium', en: 'Studies' },
    class: { nb: 'Klasse', nn: 'Klasse', en: 'Year' },
    title: { nb: 'Tittel', nn: 'Tittel', en: 'Title' },
    administrator: { nb: 'Administrator', nn: 'Administrator', en: 'Administrator' },

    filters: { nb: 'Filtre', nn: 'Filter', en: 'Filters' },
    committee: { nb: 'Komité', nn: 'Komité', en: 'Committee' },
    studyProgramme: { nb: 'Studieprogram', nn: 'Studieprogram', en: 'Study programme' },
    membership: { nb: 'Medlemskap', nn: 'Medlemskap', en: 'Membership' },
    all: { nb: 'Alle', nn: 'Alle', en: 'All' },
    allActive: { nb: 'Alle aktive', nn: 'Alle aktive', en: 'All active' },
    includeGraduatesAndNotAdmitted: {
        nb: 'Vis også uteksaminerte og ikke opptatte',
        nn: 'Vis òg uteksaminerte og dei som ikkje er tekne opp',
        en: 'Also show graduates and users who are not admitted',
    },

    select: (name: string) => ({ nb: `Velg ${name}`, nn: `Vel ${name}`, en: `Select ${name}` }),
    remove: (name: string) => ({ nb: `Fjern ${name}`, nn: `Fjern ${name}`, en: `Remove ${name}` }),
    noneSelected: { nb: 'Ingen er valgt.', nn: 'Ingen er valde.', en: 'No one is selected.' },
    unnamedUser: (id: number) => ({ nb: `Bruker ${id}`, nn: `Brukar ${id}`, en: `User ${id}` }),

    reopen: { nb: 'Åpne igjen', nn: 'Opne igjen', en: 'Reopen' },
} satisfies Texts
