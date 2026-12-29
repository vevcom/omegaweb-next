import type { Texts } from '@/lib/languages'

export const texts = {
    notStartedHere: {
        nb: 'Innloggingen startet ikke her, eller for lenge siden. Prøv igjen.',
        nn: 'Innlogginga starta ikkje her, eller for lenge sidan. Prøv igjen.',
        en: 'The login did not start here, or it started too long ago. Try again.',
    },
    notOfThisBrowser: {
        nb: 'Innloggingen hører ikke til denne nettleseren.',
        nn: 'Innlogginga høyrer ikkje til denne nettlesaren.',
        en: 'The login does not belong to this browser.',
    },
    notLoggedOut: {
        nb: 'Du ble ikke logget ut. Last inn siden på nytt for å prøve igjen.',
        nn: 'Du vart ikkje logga ut. Last inn sida på nytt for å prøve igjen.',
        en: 'You were not signed out. Reload the page to try again.',
    },
} satisfies Texts
