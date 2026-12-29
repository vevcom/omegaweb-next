import type { Texts } from '@/lib/languages'

export const texts = {
    noTransactions: {
        nb: 'Her var det tomt! Hva med å ta seg en tur innom Kiogeskabet?',
        nn: 'Her var det tomt! Kva med å ta seg ein tur innom Kiogeskabet?',
        en: 'It is empty here! How about a visit to Kiogeskabet?',
    },

    date: { nb: 'Dato', nn: 'Dato', en: 'Date' },
    description: { nb: 'Beskrivelse', nn: 'Beskriving', en: 'Description' },
    status: { nb: 'Status', nn: 'Status', en: 'Status' },
    amount: { nb: 'Beløp', nn: 'Beløp', en: 'Amount' },
    balanceChange: { nb: 'Saldoendring', nn: 'Saldoendring', en: 'Balance change' },
    feeChange: { nb: 'Gebyrendring', nn: 'Gebyrendring', en: 'Fee change' },
    reason: { nb: 'Årsak', nn: 'Årsak', en: 'Reason' },

    shopPurchase: {
        nb: 'Kjøp i butikk (for eksempel Kiogeskabet)',
        nn: 'Kjøp i butikk (til dømes Kiogeskabet)',
        en: 'Purchase in a shop (for example Kiogeskabet)',
    },
    eventPayment: { nb: 'Arrangementsbetaling', nn: 'Arrangementsbetaling', en: 'Event payment' },
    cabinBooking: { nb: 'Hyttebooking', nn: 'Hyttebooking', en: 'Cabin booking' },
    deposit: { nb: 'Innskudd', nn: 'Innskot', en: 'Deposit' },
    payout: { nb: 'Utbetaling', nn: 'Utbetaling', en: 'Payout' },
    refund: { nb: 'Refusjon', nn: 'Refusjon', en: 'Refund' },

    pending: { nb: 'Under behandling', nn: 'Under behandling', en: 'Pending' },
    succeeded: { nb: 'Fullført', nn: 'Fullført', en: 'Completed' },
    failed: { nb: 'Feilet', nn: 'Feila', en: 'Failed' },
    canceled: { nb: 'Avbrutt', nn: 'Avbroten', en: 'Cancelled' },

    paymentMethod: { nb: 'Betalingsmetode', nn: 'Betalingsmetode', en: 'Payment method' },
    bankCard: { nb: 'Bankkort', nn: 'Bankkort', en: 'Bank card' },
    manualTransfer: { nb: 'Manuell overføring', nn: 'Manuell overføring', en: 'Manual transfer' },

    period: { nb: 'Periode', nn: 'Periode', en: 'Period' },
    members: { nb: 'Medlemmer', nn: 'Medlemmer', en: 'Members' },
    nonMembers: { nb: 'Ikke-medlemmer', nn: 'Ikkje-medlemmer', en: 'Non-members' },
    price: { nb: 'Pris', nn: 'Pris', en: 'Price' },

    event: { nb: 'Arrangement', nn: 'Arrangement', en: 'Event' },
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    variant: { nb: 'Variant', nn: 'Variant', en: 'Variant' },
    quota: { nb: 'Kvote', nn: 'Kvote', en: 'Quota' },
    onWaitingList: { nb: 'På ventelisten', nn: 'På ventelista', en: 'On the waiting list' },
    location: { nb: 'Sted', nn: 'Stad', en: 'Location' },
    time: { nb: 'Tidspunkt', nn: 'Tidspunkt', en: 'Time' },

    purchase: { nb: 'Kjøp', nn: 'Kjøp', en: 'Purchase' },
    shop: { nb: 'Butikk', nn: 'Butikk', en: 'Shop' },
} satisfies Texts
