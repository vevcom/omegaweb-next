import type { Texts } from '@/lib/languages'

export const texts = {
    groupAccounts: { nb: 'Gruppekontoer', nn: 'Gruppekontoar', en: 'Group accounts' },
    newGroupAccount: { nb: 'Ny gruppekonto', nn: 'Ny gruppekonto', en: 'New group account' },
    createAccount: { nb: 'Opprett konto', nn: 'Opprett konto', en: 'Create account' },
    editAccount: { nb: 'Rediger konto', nn: 'Rediger konto', en: 'Edit account' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    payoutAccountNumber: { nb: 'Utbetalingskontonummer', nn: 'Utbetalingskontonummer', en: 'Payout account number' },

    accountOverview: { nb: 'Kontooversikt', nn: 'Kontooversikt', en: 'Account overview' },
    balance: { nb: 'Saldo', nn: 'Saldo', en: 'Balance' },
    fees: { nb: 'Avgifter', nn: 'Avgifter', en: 'Fees' },
    frozen: { nb: 'Fryst', nn: 'Frosen', en: 'Frozen' },
    accountIsFrozen: {
        nb: 'Kontoen er fryst, så ingen transaksjoner kan utføres.',
        nn: 'Kontoen er frosen, så ingen transaksjonar kan utførast.',
        en: 'The account is frozen, so no transactions can be made.',
    },
    freezeAccount: { nb: 'Frys konto', nn: 'Frys konto', en: 'Freeze account' },
    unfreezeAccount: { nb: 'Tin konto', nn: 'Tin konto', en: 'Unfreeze account' },
    freezeWarning: {
        nb: 'Dersom du mistenker at kontoen din er misbrukt, kan du fryse den. '
            + 'Alle transaksjoner knyttet til kontoen blokkeres da, og kun en administrator kan oppheve frysingen. '
            + 'Er du sikker på at du vil fryse kontoen?',
        nn: 'Dersom du mistenkjer at kontoen din er misbrukt, kan du fryse han. '
            + 'Alle transaksjonar knytte til kontoen blir då blokkerte, og berre ein administrator kan oppheve frysinga. '
            + 'Er du sikker på at du vil fryse kontoen?',
        en: 'If you suspect that your account has been misused, you can freeze it. '
            + 'All transactions connected to the account are then blocked, and only an administrator can unfreeze it. '
            + 'Are you sure you want to freeze the account?',
    },

    groups: { nb: 'Grupper', nn: 'Grupper', en: 'Groups' },
    group: { nb: 'Gruppe', nn: 'Gruppe', en: 'Group' },
    noGroups: {
        nb: 'Denne kontoen er ikke knyttet til noen grupper.',
        nn: 'Denne kontoen er ikkje knytt til nokon grupper.',
        en: 'This account is not connected to any groups.',
    },
    add: { nb: 'Legg til', nn: 'Legg til', en: 'Add' },

    paymentOptions: { nb: 'Betalingsalternativer', nn: 'Betalingsalternativ', en: 'Payment options' },
    bankCard: { nb: 'Bankkort', nn: 'Bankkort', en: 'Bank card' },
    cardIsKeptAtStripe: {
        nb: 'Du kan lagre kortinformasjonen din for senere betalinger. '
            + 'Kortinformasjonen lagres kun hos betalingsleverandøren vår, Stripe, og ikke på våre tjenere.',
        nn: 'Du kan lagre kortinformasjonen din for seinare betalingar. '
            + 'Kortinformasjonen blir berre lagra hos betalingsleverandøren vår, Stripe, og ikkje på tenarane våre.',
        en: 'You can save your card details for later payments. '
            + 'The card details are only stored by our payment provider, Stripe, and not on our servers.',
    },
    noSavedCards: {
        nb: 'Du har ingen lagrede betalingskort.',
        nn: 'Du har ingen lagra betalingskort.',
        en: 'You have no saved payment cards.',
    },
    expires: { nb: 'utløper', nn: 'går ut', en: 'expires' },
    ntnuCard: { nb: 'NTNU-kort', nn: 'NTNU-kort', en: 'NTNU card' },
    kiogeskabetNeedsCard: {
        nb: 'For å benytte Kiogeskabet på Lophtet må et NTNU-kort være registrert. '
            + 'Dette kan gjøres på Kiogeskabet på Lophtet.',
        nn: 'For å bruke Kiogeskabet på Lophtet må eit NTNU-kort vere registrert. '
            + 'Dette kan gjerast på Kiogeskabet på Lophtet.',
        en: 'To use Kiogeskabet at Lophtet, an NTNU card must be registered. '
            + 'This can be done at Kiogeskabet at Lophtet.',
    },
    cardNumber: { nb: 'Kortnummer:', nn: 'Kortnummer:', en: 'Card number:' },
    notRegistered: { nb: 'ikke registrert', nn: 'ikkje registrert', en: 'not registered' },
    disconnectCard: { nb: 'Koble fra kort', nn: 'Kople frå kort', en: 'Disconnect card' },
    disconnectWarning: {
        nb: 'Er du sikker på at du vil koble fra NTNU-kortet? '
            + 'Du kan ikke handle i Kiogeskabet før et kort er registrert på nytt.',
        nn: 'Er du sikker på at du vil kople frå NTNU-kortet? '
            + 'Du kan ikkje handle i Kiogeskabet før eit kort er registrert på nytt.',
        en: 'Are you sure you want to disconnect the NTNU card? '
            + 'You cannot buy from Kiogeskabet until a card is registered again.',
    },

    transactions: { nb: 'Transaksjoner', nn: 'Transaksjonar', en: 'Transactions' },
    seeAllTransactions: { nb: 'Se alle transaksjoner', nn: 'Sjå alle transaksjonar', en: 'See all transactions' },
} satisfies Texts
