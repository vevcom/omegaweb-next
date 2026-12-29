import type { Texts } from '@/lib/languages'

export const texts = {
    highlights: { nb: 'Fremhevinger', nn: 'Framhevingar', en: 'Highlights' },
    nothingHighlighted: {
        nb: 'Ingenting er fremhevet ennå.',
        nn: 'Ingenting er framheva enno.',
        en: 'Nothing is highlighted yet.',
    },

    expired: { nb: 'Utløpt', nn: 'Gått ut', en: 'Expired' },
    hidden: { nb: 'Skjult', nn: 'Skjult', en: 'Hidden' },
    planned: { nb: 'Planlagt', nn: 'Planlagd', en: 'Scheduled' },
    active: { nb: 'Aktiv', nn: 'Aktiv', en: 'Active' },

    event: { nb: 'Arrangement', nn: 'Arrangement', en: 'Event' },
    jobAd: { nb: 'Jobbannonse', nn: 'Jobbannonse', en: 'Job ad' },
    none: { nb: 'Ingen', nn: 'Ingen', en: 'None' },
    start: { nb: 'Start', nn: 'Start', en: 'Start' },
    end: { nb: 'Slutt', nn: 'Slutt', en: 'End' },

    newHighlight: { nb: 'Ny fremheving', nn: 'Ny framheving', en: 'New highlight' },
    create: { nb: 'Lag', nn: 'Lag', en: 'Create' },
    edit: (name: string) => ({ nb: `Rediger ${name}`, nn: `Rediger ${name}`, en: `Edit ${name}` }),
    editHighlight: { nb: 'Rediger fremheving', nn: 'Rediger framheving', en: 'Edit highlight' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    removeHighlight: { nb: 'Fjern fremheving', nn: 'Fjern framheving', en: 'Remove highlight' },
} satisfies Texts
