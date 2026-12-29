import type { Texts } from '@/lib/languages'

export const texts = {
    nameMissing: { nb: 'Varianten må ha et navn', nn: 'Varianten må ha eit namn', en: 'The variant must have a name' },
    nameTooLong: {
        nb: 'Navnet kan ha maks 50 tegn',
        nn: 'Namnet kan ha maks 50 teikn',
        en: 'The name can have at most 50 characters',
    },
    minutesNotNumber: {
        nb: 'Minuttene må være et tall',
        nn: 'Minutta må vere eit tal',
        en: 'The minutes must be a number',
    },
    priceNotNumber: { nb: 'Prisen må være et tall', nn: 'Prisen må vere eit tal', en: 'The price must be a number' },
    priceNegative: {
        nb: 'Prisen kan ikke være negativ',
        nn: 'Prisen kan ikkje vere negativ',
        en: 'The price cannot be negative',
    },
    priceMissing: {
        nb: 'En variant som tar betaling må ha en pris',
        nn: 'Ein variant som tek betaling må ha ein pris',
        en: 'A variant that takes payment must have a price',
    },
    paymentStartInvalid: {
        nb: 'Betalingsstart er ugyldig',
        nn: 'Betalingsstart er ugyldig',
        en: 'The start of the payment period is invalid',
    },
    paymentEndInvalid: {
        nb: 'Betalingsslutt er ugyldig',
        nn: 'Betalingsslutt er ugyldig',
        en: 'The end of the payment period is invalid',
    },
    slotsStartInvalid: {
        nb: 'Første tidsluke er ugyldig',
        nn: 'Første tidsluke er ugyldig',
        en: 'The first time slot is invalid',
    },

    endsBeforeStart: {
        nb: 'Påmeldingen må jo starte før den slutter',
        nn: 'Påmeldinga må jo starte før ho sluttar',
        en: 'The registration has to start before it ends',
    },
    paymentPeriodMissing: {
        nb: 'Betalingsdatoer må settes når varianten tar betaling',
        nn: 'Betalingsdatoar må setjast når varianten tek betaling',
        en: 'Payment dates must be set when the variant takes payment',
    },
    paymentEndsBeforeStart: {
        nb: 'Betalingen må jo starte før den slutter',
        nn: 'Betalinga må jo starte før ho sluttar',
        en: 'The payment has to start before it ends',
    },
    typeKept: {
        nb: 'Varianten har påmeldte, så påmeldingstypen kan ikke endres. Meld dem av først, eller legg til '
            + 'en ny variant med den andre typen.',
        nn: 'Varianten har påmelde, så påmeldingstypen kan ikkje endrast. Meld dei av først, eller legg til '
            + 'ein ny variant med den andre typen.',
        en: 'People are registered in the variant, so its type of registration cannot be changed. '
            + 'Deregister them first, or add a new variant of the other type.',
    },
    hasRegistrants: {
        nb: 'Varianten har påmeldte. Meld dem av før du fjerner den.',
        nn: 'Varianten har påmelde. Meld dei av før du fjernar han.',
        en: 'People are registered in the variant. Deregister them before you remove it.',
    },
    orderIncomplete: {
        nb: 'Rekkefølgen må nevne hver variant i arrangementet én gang.',
        nn: 'Rekkjefølgja må nemne kvar variant i arrangementet éin gong.',
        en: 'The order must name each variant of the event once.',
    },
} satisfies Texts
