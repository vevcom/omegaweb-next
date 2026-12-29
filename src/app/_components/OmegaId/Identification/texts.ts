import type { Texts } from '@/lib/languages'

export const texts = {
    notLoaded: { nb: 'Kunne ikke laste Omega-ID', nn: 'Kunne ikkje laste Omega-ID', en: 'Could not load Omega-ID' },
    loading: { nb: 'Laster inn...', nn: 'Lastar inn...', en: 'Loading...' },
    notSignedIn: {
        nb: 'Kunne ikke laste Omega-ID fordi du ikke er logget inn.',
        nn: 'Kunne ikkje laste Omega-ID fordi du ikkje er logga inn.',
        en: 'Could not load Omega-ID because you are not signed in.',
    },
} satisfies Texts
