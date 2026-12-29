import type { Texts } from '@/lib/languages'

export const texts = {
    whoToSitWith: {
        nb: 'Hvem vil du sitte med? Svar innen',
        nn: 'Kven vil du sitje med? Svar innan',
        en: 'Who do you want to sit with? Answer by',
    },
    wishes: { nb: 'Ønsker', nn: 'Ønske', en: 'Wishes' },
    wish: (number: number) => ({ nb: `Ønske ${number}`, nn: `Ønske ${number}`, en: `Wish ${number}` }),
    noWish: { nb: 'Ingen', nn: 'Ingen', en: 'No one' },
    saveWishes: { nb: 'Lagre ønskene', nn: 'Lagre ønska', en: 'Save the wishes' },
    wishedFor: (names: string) => ({
        nb: `Du ønsket deg ${names}.`,
        nn: `Du ønskte deg ${names}.`,
        en: `You asked to sit with ${names}.`,
    }),
    seatingToCome: {
        nb: 'Bordplasseringen kommer her når den er klar.',
        nn: 'Bordplasseringa kjem her når ho er klar.',
        en: 'The seating plan will be shown here when it is ready.',
    },
    noTable: {
        nb: 'Du har ikke fått et bord. Ta kontakt med arrangøren.',
        nn: 'Du har ikkje fått eit bord. Ta kontakt med arrangøren.',
        en: 'You have not been given a table. Contact the organiser.',
    },
    ownSeat: ({ table, seat }: { table: number, seat: number }) => ({
        nb: `Du sitter på bord ${table}, plass ${seat}`,
        nn: `Du sit på bord ${table}, plass ${seat}`,
        en: `You are sitting at table ${table}, seat ${seat}`,
    }),
    tableSide: (number: number) => ({ nb: `Side ${number}`, nn: `Side ${number}`, en: `Side ${number}` }),
} satisfies Texts
