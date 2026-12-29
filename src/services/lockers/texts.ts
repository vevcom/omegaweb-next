import type { Texts } from '@/lib/languages'

export const texts = {
    floorRequired: { nb: 'Etasje må fylles ut', nn: 'Etasje må fyllast ut', en: 'Floor is required' },
    lockerNumberRequired: {
        nb: 'Skapnummer må fylles ut',
        nn: 'Skapnummer må fyllast ut',
        en: 'Locker number is required',
    },
    releaseBeforeDeleting: {
        nb: 'Skapet er reservert. Frigi skapet før det slettes.',
        nn: 'Skapet er reservert. Frigi skapet før det blir sletta.',
        en: 'The locker is reserved. Release the locker before deleting it.',
    },
} satisfies Texts
