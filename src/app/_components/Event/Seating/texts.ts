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

    noOneHasPlace: {
        nb: 'Ingen har fått plass ennå.',
        nn: 'Ingen har fått plass enno.',
        en: 'No one has got a place yet.',
    },
    haveSentWishes: (count: number, total: number) => ({
        nb: `${count} av ${total} har sendt ønsker.`,
        nn: `${count} av ${total} har sendt ønske.`,
        en: `${count} of ${total} have sent wishes.`,
    }),
    openingWishesExplained: {
        nb: 'Gjestene får beskjed når du åpner, og kan velge hvem de vil sitte med.',
        nn: 'Gjestene får beskjed når du opnar, og kan velje kven dei vil sitje med.',
        en: 'The guests are told when you open, and can choose who they want to sit with.',
    },
    changeDeadline: { nb: 'Endre fristen', nn: 'Endre fristen', en: 'Change the deadline' },
    openForWishes: { nb: 'Åpne for ønsker', nn: 'Opne for ønske', en: 'Open for wishes' },
    wishesDeadline: { nb: 'Frist for ønsker', nn: 'Frist for ønske', en: 'Deadline for wishes' },
    seatingIsPublished: {
        nb: 'Gjestene ser bordet sitt. Det du lagrer vises for dem med en gang.',
        nn: 'Gjestene ser bordet sitt. Det du lagrar, blir vist for dei med ein gong.',
        en: 'The guests see their table. What you save is shown to them at once.',
    },
    seatingIsNotPublished: {
        nb: 'Gjestene ser ikke bordene før du publiserer, og får beskjed når du gjør det.',
        nn: 'Gjestene ser ikkje borda før du publiserer, og får beskjed når du gjer det.',
        en: 'The guests do not see the tables until you publish, and are told when you do.',
    },
    saveSeatingFirst: {
        nb: 'Lagre plasseringen før du publiserer.',
        nn: 'Lagre plasseringa før du publiserer.',
        en: 'Save the seating before you publish.',
    },
    hideTables: { nb: 'Skjul bordene', nn: 'Skjul borda', en: 'Hide the tables' },
    publishTables: { nb: 'Publiser bordene', nn: 'Publiser borda', en: 'Publish the tables' },
    seating: { nb: 'Bordplassering', nn: 'Bordplassering', en: 'Seating' },
    version: { nb: 'Versjon', nn: 'Versjon', en: 'Version' },

    tablesAndPlaces: { nb: 'Bord og plasser', nn: 'Bord og plassar', en: 'Tables and seats' },
    makeDraft: { nb: 'Lag utkast', nn: 'Lag utkast', en: 'Make a draft' },
    makeNewDraft: { nb: 'Lag nytt utkast', nn: 'Lag nytt utkast', en: 'Make a new draft' },
    guestsAndPlaces: (guests: number, places: number) => ({
        nb: `${guests} ${guests === 1 ? 'gjest' : 'gjester'}, ${places} ${places === 1 ? 'plass' : 'plasser'}`,
        nn: `${guests} ${guests === 1 ? 'gjest' : 'gjester'}, ${places} ${places === 1 ? 'plass' : 'plassar'}`,
        en: `${guests} ${guests === 1 ? 'guest' : 'guests'}, ${places} ${places === 1 ? 'seat' : 'seats'}`,
    }),
    writeTablesLike: {
        nb: 'Skriv bordene som 5x8, eller hvert bord for seg som 10, 10, 8, 8.',
        nn: 'Skriv borda som 5x8, eller kvart bord for seg som 10, 10, 8, 8.',
        en: 'Write the tables as 5x8, or each table by itself as 10, 10, 8, 8.',
    },
    gotAWish: { nb: 'fikk minst ett ønske', nn: 'fekk minst eitt ønske', en: 'got at least one wish' },
    gotAllWishes: { nb: 'fikk alle ønskene', nn: 'fekk alle ønska', en: 'got all their wishes' },
    committeesTogether: {
        nb: 'komiteer samlet ved ett bord',
        nn: 'komitear samla ved eitt bord',
        en: 'committees together at one table',
    },
    guestWishedFor: (guest: string, wished: string) => ({
        nb: `${guest} ønsket seg ${wished || 'ingen'}.`,
        nn: `${guest} ønskte seg ${wished || 'ingen'}.`,
        en: `${guest} wished for ${wished || 'no one'}.`,
    }),
    selectSomeone: {
        nb: 'Velg noen for å se ønskene, og dra dem til en ledig plass eller oppå en de skal bytte med.',
        nn: 'Vel nokon for å sjå ønska, og dra dei til ein ledig plass eller oppå ein dei skal byte med.',
        en: 'Choose someone to see their wishes, and drag them to a free seat or onto someone they are to '
            + 'swap with.',
    },
    withoutTable: (count: number) => ({
        nb: `Uten bord (${count})`,
        nn: `Utan bord (${count})`,
        en: `Without a table (${count})`,
    }),
    moveHere: { nb: 'Flytt hit', nn: 'Flytt hit', en: 'Move here' },
    table: (number: number) => ({ nb: `Bord ${number}`, nn: `Bord ${number}`, en: `Table ${number}` }),
    freePlace: (number: number) => ({
        nb: `Ledig plass ${number}`,
        nn: `Ledig plass ${number}`,
        en: `Free seat ${number}`,
    }),
    wishesFulfilled: {
        nb: 'Antall ønsker som er oppfylt',
        nn: 'Talet på ønske som er oppfylte',
        en: 'Number of wishes fulfilled',
    },
    lockGuest: (guest: string) => ({
        nb: `Lås ${guest} til plassen`,
        nn: `Lås ${guest} til plassen`,
        en: `Lock ${guest} to the seat`,
    }),
    unlockGuest: (guest: string) => ({
        nb: `Lås opp ${guest} til plassen`,
        nn: `Lås opp plassen til ${guest}`,
        en: `Unlock ${guest} from the seat`,
    }),
    lockToPlace: { nb: 'Lås til plassen', nn: 'Lås til plassen', en: 'Lock to the seat' },
    keepsPlace: {
        nb: 'Beholder plassen i neste utkast',
        nn: 'Beheld plassen i neste utkast',
        en: 'Keeps the seat in the next draft',
    },

    weighting: { nb: 'Vekting', nn: 'Vekting', en: 'Weighting' },
    weightingExplained: {
        nb: 'Utkastet prøver å få flest mulig poeng. Endringer brukes neste gang du lager et utkast.',
        nn: 'Utkastet prøver å få flest mogleg poeng. Endringar blir brukte neste gong du lagar eit utkast.',
        en: 'The draft tries to get as many points as possible. Changes are used the next time you make a draft.',
    },
    pointsForWishes: {
        nb: 'Poeng for ønsker, det nærmeste først',
        nn: 'Poeng for ønske, det næraste først',
        en: 'Points for wishes, the closest first',
    },
    firstWishFulfilled: { nb: 'Første oppfylte ønske', nn: 'Første oppfylte ønske', en: 'First wish fulfilled' },
    secondWishFulfilled: { nb: 'Andre oppfylte ønske', nn: 'Andre oppfylte ønske', en: 'Second wish fulfilled' },
    thirdWishFulfilled: { nb: 'Tredje oppfylte ønske', nn: 'Tredje oppfylte ønske', en: 'Third wish fulfilled' },
    mutualWish: { nb: 'Gjensidig ønske', nn: 'Gjensidig ønske', en: 'Mutual wish' },
    pointsByNearness: {
        nb: 'Prosent av poengene etter hvor nær de sitter',
        nn: 'Prosent av poenga etter kor nær dei sit',
        en: 'Per cent of the points by how close they sit',
    },
    beside: { nb: 'Ved siden av', nn: 'Ved sida av', en: 'Next to each other' },
    across: { nb: 'Rett overfor', nn: 'Rett overfor', en: 'Directly opposite' },
    diagonal: { nb: 'Diagonalt overfor', nn: 'Diagonalt overfor', en: 'Diagonally opposite' },
    elsewhereAtTable: { nb: 'Ellers ved bordet', nn: 'Elles ved bordet', en: 'Elsewhere at the table' },
    deductions: { nb: 'Trekk', nn: 'Trekk', en: 'Deductions' },
    committeeSplit: {
        nb: 'Per ekstra bord en komité deles på',
        nn: 'Per ekstra bord ein komité blir delt på',
        en: 'For each extra table a committee is split between',
    },
    emptyPlaces: { nb: 'For tomme plasser', nn: 'For tomme plassar', en: 'For empty seats' },
    reset: { nb: 'Tilbakestill', nn: 'Tilbakestill', en: 'Reset' },
} satisfies Texts
