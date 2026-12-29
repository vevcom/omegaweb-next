import type { Texts } from '@/lib/languages'

export const texts = {
    oneAccountRequired: {
        nb: 'Enten bruker-ID eller konto-ID må være oppgitt.',
        nn: 'Anten brukar-ID eller konto-ID må vere oppgitt.',
        en: 'Either a user ID or an account ID must be given.',
    },
    anyAccountRequired: {
        nb: 'Minst én konto-ID, bruker-ID eller gruppe-ID må være oppgitt.',
        nn: 'Minst éin konto-ID, brukar-ID eller gruppe-ID må vere oppgitt.',
        en: 'At least one account ID, user ID or group ID must be given.',
    },

    feesNegative: {
        nb: 'Avgiftene kan ikke være negative.',
        nn: 'Avgiftene kan ikkje vere negative.',
        en: 'The fees cannot be negative.',
    },
    amountNegative: {
        nb: 'Beløpet kan ikke være negativt.',
        nn: 'Beløpet kan ikkje vere negativt.',
        en: 'The amount cannot be negative.',
    },
    amountOrFeesRequired: {
        nb: 'Både beløp og avgifter kan ikke være 0 samtidig.',
        nn: 'Både beløp og avgifter kan ikkje vere 0 samstundes.',
        en: 'The amount and the fees cannot both be 0.',
    },
    cardDepositTooSmall: (minimum: string) => ({
        nb: `Innskudd med kort må være minst ${minimum}.`,
        nn: `Innskot med kort må vere minst ${minimum}.`,
        en: `A deposit by card must be at least ${minimum}.`,
    }),

    paymentAlreadyRequested: {
        nb: 'Betalingen har allerede blitt forespurt.',
        nn: 'Betalinga er alt førespurd.',
        en: 'The payment has already been requested.',
    },
    manualPaymentNotStarted: {
        nb: 'Manuelle betalinger trenger ikke å startes.',
        nn: 'Manuelle betalingar treng ikkje å startast.',
        en: 'Manual payments do not need to be started.',
    },
    stripeRequestFailed: {
        nb: 'Noe gikk galt med forespørselen til Stripe.',
        nn: 'Noko gjekk gale med førespurnaden til Stripe.',
        en: 'Something went wrong with the request to Stripe.',
    },
    paymentCanceledBeforeStart: {
        nb: 'Betalingen ble avbrutt før den kom i gang.',
        nn: 'Betalinga vart avbroten før ho kom i gang.',
        en: 'The payment was cancelled before it got started.',
    },
    unsupportedProvider: {
        nb: 'Prøvde å bruke en betalingsleverandør som ikke støttes.',
        nn: 'Prøvde å bruke ein betalingsleverandør som ikkje er støtta.',
        en: 'Tried to use a payment provider that is not supported.',
    },
    paymentAlreadyCompleted: {
        nb: 'Betalingen er allerede gjennomført.',
        nn: 'Betalinga er alt gjennomført.',
        en: 'The payment has already been completed.',
    },
    couldNotCancelAtStripe: {
        nb: 'Betalingen kunne ikke avbrytes hos Stripe. Prøv igjen.',
        nn: 'Betalinga kunne ikkje avbrytast hos Stripe. Prøv igjen.',
        en: 'The payment could not be cancelled at Stripe. Try again.',
    },

    onlyPendingCanBeCanceled: {
        nb: 'Bare en ventende transaksjon kan kanselleres.',
        nn: 'Berre ein ventande transaksjon kan kansellerast.',
        en: 'Only a pending transaction can be cancelled.',
    },
    failedForUnknownReason: {
        nb: 'Transaksjonen feilet av ukjent årsak.',
        nn: 'Transaksjonen feila av ukjend årsak.',
        en: 'The transaction failed for an unknown reason.',
    },
    accountFrozen: {
        nb: 'En eller flere kontoer er frossene.',
        nn: 'Ein eller fleire kontoar er frosne.',
        en: 'One or more accounts are frozen.',
    },
    paymentFailed: { nb: 'Betaling mislyktes.', nn: 'Betalinga mislykkast.', en: 'The payment failed.' },
    paymentAlreadyUsed: {
        nb: 'Betalingen er allerede brukt av en annen transaksjon.',
        nn: 'Betalinga er alt brukt av ein annan transaksjon.',
        en: 'The payment has already been used by another transaction.',
    },
    invalidAmounts: {
        nb: 'Ugyldige beløp og/eller gebyrer.',
        nn: 'Ugyldige beløp og/eller gebyr.',
        en: 'Invalid amounts and/or fees.',
    },
    invalidTotal: { nb: 'Ugyldig totalbeløp.', nn: 'Ugyldig totalbeløp.', en: 'Invalid total amount.' },
    insufficientFunds: {
        nb: 'Ikke nok midler for å utføre transaksjonen.',
        nn: 'Ikkje nok midlar til å utføre transaksjonen.',
        en: 'Not enough funds to make the transaction.',
    },
    feesMissing: { nb: 'Manglende gebyrer.', nn: 'Manglande gebyr.', en: 'Missing fees.' },
    invalidFeesTotal: { nb: 'Ugyldig sum av gebyrer.', nn: 'Ugyldig sum av gebyr.', en: 'Invalid sum of fees.' },

    onlySucceededCanBeReversed: {
        nb: 'Bare en vellykket transaksjon kan reverseres.',
        nn: 'Berre ein vellykka transaksjon kan reverserast.',
        en: 'Only a successful transaction can be reversed.',
    },
    refundAccountRequired: {
        nb: 'Beløpet går ikke opp ved å bare bytte fortegn - oppgi hvilken konto resten skal krediteres.',
        nn: 'Beløpet går ikkje opp ved berre å byte forteikn - oppgi kva konto resten skal krediterast.',
        en: 'The amount does not add up by only changing the signs - give the account the rest is to be credited to.',
    },
    onlyFailedCanBeReimbursed: {
        nb: 'Bare en mislykket eller kansellert transaksjon kan tilbakebetales på denne måten.',
        nn: 'Berre ein mislykka eller kansellert transaksjon kan betalast tilbake på denne måten.',
        en: 'Only a failed or cancelled transaction can be repaid in this way.',
    },
    noStripePayment: {
        nb: 'Det finnes ingen Stripe-betaling å tilbakebetale.',
        nn: 'Det finst inga Stripe-betaling å betale tilbake.',
        en: 'There is no Stripe payment to repay.',
    },
    paymentNotSucceeded: {
        nb: 'Betalingen har ikke gått gjennom.',
        nn: 'Betalinga har ikkje gått gjennom.',
        en: 'The payment has not gone through.',
    },
    noPayer: {
        nb: 'Fant ingen betaler å tilbakebetale til.',
        nn: 'Fann ingen betalar å betale tilbake til.',
        en: 'Found no payer to repay.',
    },
    alreadyCorrected: {
        nb: 'Denne transaksjonen er allerede korrigert.',
        nn: 'Denne transaksjonen er alt korrigert.',
        en: 'This transaction has already been corrected.',
    },

    caseAlreadyResolved: {
        nb: 'Denne saken er allerede løst.',
        nn: 'Denne saka er alt løyst.',
        en: 'This case has already been resolved.',
    },
} satisfies Texts
