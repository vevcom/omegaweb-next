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
} satisfies Texts
