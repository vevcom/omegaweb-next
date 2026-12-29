import type { Texts } from '@/lib/languages'

export const texts = {
    needsFollowUp: { nb: 'Trenger oppfølging', nn: 'Treng oppfølging', en: 'Needs follow-up' },
    explanation: {
        nb: 'Åpne saker om en transaksjon eller betaling (f.eks. en Stripe-dispute, en refusjon gjort '
            + 'direkte hos Stripe, en automatisk tilbakebetaling som mislyktes, eller en feil funnet av '
            + 'den automatiske gjennomgangen av hovedboken). Disse må håndteres manuelt.',
        nn: 'Opne saker om ein transaksjon eller ei betaling (t.d. ein Stripe-dispute, ein refusjon gjord '
            + 'direkte hos Stripe, ei automatisk tilbakebetaling som mislykkast, eller ein feil funnen av '
            + 'den automatiske gjennomgangen av hovudboka). Desse må handterast manuelt.',
        en: 'Open cases about a transaction or payment (e.g. a Stripe dispute, a refund made directly at Stripe, '
            + 'an automatic repayment that failed, or an error found by the automatic review of the ledger). '
            + 'These must be handled manually.',
    },
    noCases: {
        nb: 'Ingen saker trenger oppfølging akkurat nå.',
        nn: 'Ingen saker treng oppfølging akkurat no.',
        en: 'No cases need follow-up right now.',
    },
    date: { nb: 'Dato', nn: 'Dato', en: 'Date' },
    problem: { nb: 'Problem', nn: 'Problem', en: 'Problem' },
    transaction: { nb: 'Transaksjon', nn: 'Transaksjon', en: 'Transaction' },
    payment: { nb: 'Betaling', nn: 'Betaling', en: 'Payment' },
    amount: { nb: 'Beløp', nn: 'Beløp', en: 'Amount' },
    resolution: { nb: 'Løsning', nn: 'Løysing', en: 'Resolution' },
    whatWasDone: { nb: 'Hva ble gjort?', nn: 'Kva vart gjort?', en: 'What was done?' },
    resolve: { nb: 'Løs', nn: 'Løys', en: 'Resolve' },
} satisfies Texts
