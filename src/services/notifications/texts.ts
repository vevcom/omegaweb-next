import type { Texts } from '@/lib/languages'

export const texts = {
    methodsNotAvailable: {
        nb: 'Metodene må være blant de tilgjengelige metodene.',
        nn: 'Metodane må vere blant dei tilgjengelege metodane.',
        en: 'The methods must be among the available methods.',
    },
    unknownPushService: {
        nb: 'Nettleseren bruker en push-tjeneste vi ikke støtter',
        nn: 'Nettlesaren bruker ei push-teneste vi ikkje støttar',
        en: 'The browser uses a push service we do not support',
    },
} satisfies Texts
