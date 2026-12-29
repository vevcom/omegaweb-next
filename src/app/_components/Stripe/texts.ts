import type { Texts } from '@/lib/languages'

export const texts = {
    notReady: {
        nb: 'Stripe er ikke initialisert ennå.',
        nn: 'Stripe er ikkje initialisert enno.',
        en: 'Stripe is not initialised yet.',
    },
    notSubmitted: {
        nb: 'En feil oppsto da betalingen skulle sendes inn.',
        nn: 'Det oppstod ein feil då betalinga skulle sendast inn.',
        en: 'An error occurred when submitting the payment.',
    },
    notConfirmed: {
        nb: 'En feil oppsto da betalingen skulle bekreftes.',
        nn: 'Det oppstod ein feil då betalinga skulle stadfestast.',
        en: 'An error occurred when confirming the payment.',
    },
    notSaved: {
        nb: 'En feil oppsto ved lagring av informasjon.',
        nn: 'Det oppstod ein feil då informasjonen skulle lagrast.',
        en: 'An error occurred when saving the information.',
    },
} satisfies Texts
