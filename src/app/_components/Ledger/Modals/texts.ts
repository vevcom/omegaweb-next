import type { Texts } from '@/lib/languages'

export const texts = {
    makeDeposit: { nb: 'Sett inn', nn: 'Set inn', en: 'Deposit' },
    newDeposit: { nb: 'Nytt innskudd', nn: 'Nytt innskot', en: 'New deposit' },
    registerPayout: { nb: 'Registrer utbetaling', nn: 'Registrer utbetaling', en: 'Register payout' },
    newPayout: { nb: 'Ny utbetaling', nn: 'Ny utbetaling', en: 'New payout' },
    amount: { nb: 'Beløp', nn: 'Beløp', en: 'Amount' },
    fees: { nb: 'Avgifter', nn: 'Avgifter', en: 'Fees' },
    comment: { nb: 'Kommentar', nn: 'Kommentar', en: 'Comment' },

    payForRegistration: { nb: 'Betal for påmelding', nn: 'Betal for påmelding', en: 'Pay for the registration' },
    eventCosts: (price: string) => ({
        nb: `Dette arrangementet koster ${price}.`,
        nn: `Dette arrangementet kostar ${price}.`,
        en: `This event costs ${price}.`,
    }),
    pay: { nb: 'Betal', nn: 'Betal', en: 'Pay' },
    payWith: { nb: 'Betal med', nn: 'Betal med', en: 'Pay with' },
    manualPayment: { nb: 'Manuell betaling', nn: 'Manuell betaling', en: 'Manual payment' },
    usedWithCare: { nb: 'Jeg bruker dette med omhu.', nn: 'Eg bruker dette med omhug.', en: 'I use this with care.' },
    total: { nb: 'Totalt', nn: 'Totalt', en: 'Total' },
    fromBalance: { nb: 'Fra kontosaldo', nn: 'Frå kontosaldo', en: 'From the account balance' },

    addBankCard: { nb: 'Legg til bankkort', nn: 'Legg til bankkort', en: 'Add a bank card' },
    stripeNotLoaded: {
        nb: 'Noe gikk galt da Stripe skulle lastes inn.',
        nn: 'Noko gjekk gale då Stripe skulle lastast inn.',
        en: 'Something went wrong when loading Stripe.',
    },
    paymentNotCreated: {
        nb: 'Noe gikk galt ved opprettelse av betalingen.',
        nn: 'Noko gjekk gale då betalinga skulle opprettast.',
        en: 'Something went wrong when creating the payment.',
    },
} satisfies Texts
