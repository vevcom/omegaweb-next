import type { Texts } from '@/lib/languages'

export const texts = {
    startRequired: { nb: 'Start må fylles ut', nn: 'Start må fyllast ut', en: 'Start is required' },
    endRequired: { nb: 'Slutt må fylles ut', nn: 'Slutt må fyllast ut', en: 'End is required' },
    mustStartBeforeEnd: {
        nb: 'Fremhevingen må starte før den slutter',
        nn: 'Framhevinga må starte før ho sluttar',
        en: 'The highlight must start before it ends',
    },
    eventOrJobAd: {
        nb: 'Velg enten et arrangement eller en jobbannonse',
        nn: 'Vel anten eit arrangement eller ein jobbannonse',
        en: 'Choose either an event or a job ad',
    },
    endsAfterEvent: {
        nb: 'Fremhevingen kan ikke slutte etter arrangementet',
        nn: 'Framhevinga kan ikkje slutte etter arrangementet',
        en: 'The highlight cannot end after the event',
    },
    activeJobAdsOnly: {
        nb: 'Bare aktive jobbannonser kan fremheves',
        nn: 'Berre aktive jobbannonsar kan framhevast',
        en: 'Only active job ads can be highlighted',
    },
} satisfies Texts
