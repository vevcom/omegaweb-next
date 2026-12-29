import { slotsInWords } from '@/services/events/slots/display'
import type { Texts } from '@/lib/languages'

export const texts = {
    canRegister: { nb: 'kan melde seg på', nn: 'kan melde seg på', en: 'can register' },
    everyoneLoggedIn: { nb: 'Alle som er logget inn', nn: 'Alle som er logga inn', en: 'Everyone who is signed in' },
    canAdministrate: {
        nb: 'kan administrere arrangementet',
        nn: 'kan administrere arrangementet',
        en: 'can administer the event',
    },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    create: { nb: 'Lag', nn: 'Lag', en: 'Create' },

    newEvent: { nb: 'Nytt arrangement', nn: 'Nytt arrangement', en: 'New event' },
    createDraft: { nb: 'Opprett utkast', nn: 'Opprett utkast', en: 'Create draft' },
    kind: { nb: 'Type', nn: 'Type', en: 'Type' },
    hostedBy: { nb: 'Arrangeres av', nn: 'Arrangert av', en: 'Organised by' },
    noCommittee: { nb: 'Ingen komité', nn: 'Ingen komité', en: 'No committee' },

    tags: { nb: 'Tagger', nn: 'Taggar', en: 'Tags' },
    description: { nb: 'Beskrivelse', nn: 'Beskriving', en: 'Description' },
    colour: { nb: 'Farge', nn: 'Farge', en: 'Colour' },

    openInGoogleMaps: { nb: 'Åpne i Google Maps', nn: 'Opne i Google Maps', en: 'Open in Google Maps' },

    places: { nb: 'Plasser', nn: 'Plassar', en: 'Places' },
    placesTaken: ({ taken, places }: { taken: number, places: number }) => ({
        nb: `${taken} av ${places} ${places === 1 ? 'plass' : 'plasser'} er tatt`,
        nn: `${taken} av ${places} ${places === 1 ? 'plass er teken' : 'plassar er tekne'}`,
        en: `${taken} of ${places} ${places === 1 ? 'place is' : 'places are'} taken`,
    }),
    howQuotasFill: {
        nb: 'Kvotene fylles ovenfra: du får plass i den første du kan melde deg på som har ledig.',
        nn: 'Kvotane blir fylte ovanfrå: du får plass i den første du kan melde deg på som har ledig.',
        en: 'The quotas are filled from the top: you get a place in the first one open to you that has room.',
    },
    filledFirst: { nb: 'Fylles først', nn: 'Blir fylt først', en: 'Filled first' },
    openForYou: { nb: 'Åpen for deg', nn: 'Open for deg', en: 'Open to you' },
    notForYou: { nb: 'Ikke for deg', nn: 'Ikkje for deg', en: 'Not open to you' },

    schedule: { nb: 'Timeplan', nn: 'Timeplan', en: 'Schedule' },
    scheduleOf: (variant: string) => ({
        nb: `Timeplan, ${variant}`,
        nn: `Timeplan, ${variant}`,
        en: `Schedule, ${variant}`,
    }),
    noSlotRegistration: {
        nb: 'Arrangementet har ingen påmelding til tidsluker ennå.',
        nn: 'Arrangementet har inga påmelding til tidsluker enno.',
        en: 'The event has no registration for time slots yet.',
    },
    noSlots: {
        nb: 'Varianten har ingen tidsluker ennå.',
        nn: 'Varianten har ingen tidsluker enno.',
        en: 'The variant has no time slots yet.',
    },
    nobodyRegistered: {
        nb: 'Ingen har meldt seg på ennå.',
        nn: 'Ingen har meldt seg på enno.',
        en: 'No one has registered yet.',
    },
    free: { nb: 'Ledig', nn: 'Ledig', en: 'Free' },
    onWaitingList: { nb: 'På venteliste', nn: 'På venteliste', en: 'On the waiting list' },

    notAsCompany: {
        nb: 'Du kan ikke melde deg på som bedrift.',
        nn: 'Du kan ikkje melde deg på som bedrift.',
        en: 'You cannot register as a company.',
    },
    logInToRegister: {
        nb: 'Logg inn for å melde deg på',
        nn: 'Logg inn for å melde deg på',
        en: 'Sign in to register',
    },
    companySeesHolders: {
        nb: 'Bedriften ser navn, e-post, klassetrinn og studieprogram for dem som har en tidsluke, og hvilken de har.',
        nn: 'Bedrifta ser namn, e-post, klassetrinn og studieprogram for dei som har ei tidsluke, og kva for ei dei har.',
        en: 'The company sees the name, email, year of study and study programme of those with a time slot, '
            + 'and which one they have.',
    },
    register: { nb: 'Meld meg på', nn: 'Meld meg på', en: 'Register' },
    joinWaitingList: { nb: 'Meld meg på ventelisten', nn: 'Meld meg på ventelista', en: 'Join the waiting list' },
    registrationOver: { nb: 'Påmeldingen er over', nn: 'Påmeldinga er over', en: 'Registration is over' },
    full: { nb: 'Fullt', nn: 'Fullt', en: 'Full' },
    registered: { nb: 'Påmeldt', nn: 'Påmeld', en: 'Registered' },
    placeIsBinding: {
        nb: 'Påmeldingen er bindende. Er du sikker på at du vil melde deg på?',
        nn: 'Påmeldinga er bindande. Er du sikker på at du vil melde deg på?',
        en: 'The registration is binding. Are you sure you want to register?',
    },
    waitingListIsBinding: {
        nb: 'Påmeldingen er bindende fra du får plass. Er du sikker på at du vil melde deg på ventelisten?',
        nn: 'Påmeldinga er bindande frå du får plass. Er du sikker på at du vil melde deg på ventelista?',
        en: 'The registration is binding once you get a place. Are you sure you want to join the waiting list?',
    },
    deregister: { nb: 'Meld meg av', nn: 'Meld meg av', en: 'Deregister' },
    leaveWaitingList: { nb: 'Meld meg av ventelisten', nn: 'Meld meg av ventelista', en: 'Leave the waiting list' },
    deadlineOver: {
        nb: 'Påmeldingsfristen er over. Ta kontakt med arrangørene om du ikke kan komme.',
        nn: 'Påmeldingsfristen er over. Ta kontakt med arrangørane om du ikkje kan kome.',
        en: 'The registration deadline has passed. Contact the organisers if you cannot come.',
    },
    registerAsAdmin: {
        nb: 'Meld meg på som administrator',
        nn: 'Meld meg på som administrator',
        en: 'Register as administrator',
    },
    deregisterAsAdmin: {
        nb: 'Meld meg av som administrator',
        nn: 'Meld meg av som administrator',
        en: 'Deregister as administrator',
    },
    tooManyDots: {
        nb: 'Du har for mange prikker og kan derfor ikke melde deg på arrangementer.',
        nn: 'Du har for mange prikkar og kan derfor ikkje melde deg på arrangement.',
        en: 'You have too many dots, so you cannot register for events.',
    },
    note: { nb: 'Notat', nn: 'Notat', en: 'Note' },
    updateNote: { nb: 'Oppdater notat', nn: 'Oppdater notat', en: 'Update note' },
    user: { nb: 'Bruker', nn: 'Brukar', en: 'User' },
    variant: { nb: 'Variant', nn: 'Variant', en: 'Variant' },

    slot: { nb: 'Tidsluke', nn: 'Tidsluke', en: 'Time slot' },
    slotsFree: ({ day, free, slots }: { day: string | null, free: number, slots: number }) => ({
        nb: `Tidsluker${day ? ` ${day}` : ''}, ${free} av ${slots} ledige`,
        nn: `Tidsluker${day ? ` ${day}` : ''}, ${free} av ${slots} ledige`,
        en: `Time slots${day ? ` ${day}` : ''}, ${free} of ${slots} free`,
    }),
    slotIsYours: { nb: 'din tidsluke', nn: 'tidsluka di', en: 'your time slot' },
    slotIsFree: { nb: 'ledig', nn: 'ledig', en: 'free' },
    slotIsTaken: { nb: 'opptatt', nn: 'oppteken', en: 'taken' },
    chooseSlot: { nb: 'Velg en tidsluke', nn: 'Vel ei tidsluke', en: 'Choose a time slot' },
    yourSlot: { nb: 'Din tidsluke:', nn: 'Tidsluka di:', en: 'Your time slot:' },
    switchTo: (slot: string) => ({ nb: `Bytt til ${slot}`, nn: `Byt til ${slot}`, en: `Switch to ${slot}` }),

    followsEventStart: {
        nb: 'Følger arrangementets start',
        nn: 'Følgjer starten på arrangementet',
        en: 'Follows the start of the event',
    },
    firstSlotStarts: { nb: 'Første tidsluke starter', nn: 'Første tidsluke startar', en: 'First time slot starts' },
    totalMinutes: { nb: 'Varer i alt, minutter', nn: 'Varer i alt, minutt', en: 'Total length, minutes' },
    slotMinutes: { nb: 'Hver tidsluke, minutter', nn: 'Kvar tidsluke, minutt', en: 'Each time slot, minutes' },
    breakMinutes: { nb: 'Pause mellom, minutter', nn: 'Pause mellom, minutt', en: 'Break between, minutes' },
    longBreaks: { nb: 'Lengre pauser innimellom', nn: 'Lengre pausar innimellom', en: 'Longer breaks now and then' },
    longBreakEveryMinutes: {
        nb: 'Lengre pause hvert n-te minutt fra start',
        nn: 'Lengre pause kvart n-te minutt frå start',
        en: 'Longer break every n minutes from the start',
    },
    longBreakMinutes: { nb: 'Lengre pause, minutter', nn: 'Lengre pause, minutt', en: 'Longer break, minutes' },
    whichBreakIsLonger: {
        nb: 'Den første pausen som begynner ved eller etter hvert slikt minutt, regnet fra første tidsluke, '
            + 'blir lengre.',
        nn: 'Den første pausen som byrjar ved eller etter kvart slikt minutt, rekna frå første tidsluke, '
            + 'blir lengre.',
        en: 'The first break that begins at or after each such minute, counted from the first time slot, is '
            + 'a longer one.',
    },

    slotHolders: { nb: 'De som har en tidsluke', nn: 'Dei som har ei tidsluke', en: 'Those with a time slot' },
    slotsReplaced: ({ slots, day, holders }: { slots: number, day: string | null, holders: number }) => ({
        nb: `Timeplanen gir ${slotsInWords(slots).nb}${day ? ` ${day}` : ''}, og ikke de som er lagret. `
            + `${holders === 1 ? 'Én har' : `${holders} har`} en tidsluke. `
            + 'De som får en annen tid, får beskjed når du lagrer.',
        nn: `Timeplanen gir ${slotsInWords(slots).nn}${day ? ` ${day}` : ''}, og ikkje dei som er lagra. `
            + `${holders === 1 ? 'Éin har' : `${holders} har`} ei tidsluke. `
            + 'Dei som får ei anna tid, får beskjed når du lagrar.',
        en: `The schedule gives ${slotsInWords(slots).en}${day ? ` ${day}` : ''}, and not the ones that are saved. `
            + `${holders === 1 ? '1 person has' : `${holders} people have`} a time slot. `
            + 'Those who get another time are told when you save.',
    }),
    placeEach: { nb: 'Plasser hver', nn: 'Plasser kvar', en: 'Place each one' },
    placeEachHint: {
        nb: 'I en ny tidsluke, eller på ventelisten når de ikke rekker',
        nn: 'I ei ny tidsluke, eller på ventelista når dei ikkje rekk',
        en: 'In a new time slot, or on the waiting list when there are not enough time slots',
    },
    deregisterAll: { nb: 'Meld av alle', nn: 'Meld av alle', en: 'Deregister everyone' },
    deregisterAllHint: {
        nb: 'Alle påmeldte til varianten, også de på ventelisten. Det de har betalt, gis tilbake. Er noen '
            + 'markert som betalt, må dere betale tilbake selv',
        nn: 'Alle påmelde til varianten, òg dei på ventelista. Det dei har betalt, blir gitt tilbake. Er '
            + 'nokon markert som betalt, må de betale tilbake sjølve',
        en: 'Everyone registered in the variant, also those on the waiting list. What they have paid is '
            + 'refunded. If anyone is marked as paid, you must refund them yourselves',
    },
    hadSlot: (slot: string) => ({ nb: `Hadde ${slot}`, nn: `Hadde ${slot}`, en: `Had ${slot}` }),
    newSlotFor: (name: string) => ({
        nb: `Ny tidsluke for ${name}`,
        nn: `Ny tidsluke for ${name}`,
        en: `New time slot for ${name}`,
    }),
    waitingList: { nb: 'Venteliste', nn: 'Venteliste', en: 'Waiting list' },

    aboutEvent: { nb: 'Om arrangementet', nn: 'Om arrangementet', en: 'About the event' },
    rules: { nb: 'Regler', nn: 'Reglar', en: 'Rules' },
    registration: { nb: 'Påmelding', nn: 'Påmelding', en: 'Registration' },
    whoCanWhat: { nb: 'Hvem kan hva', nn: 'Kven kan kva', en: 'Who can do what' },

    shownWithoutRegistration: {
        nb: 'Arrangementet vises uten påmelding.',
        nn: 'Arrangementet blir vist utan påmelding.',
        en: 'The event is shown without registration.',
    },
    noRegistration: { nb: 'Ingen påmelding', nn: 'Inga påmelding', en: 'No registration' },
    noRegistrationHint: { nb: 'Folk bare møter opp', nn: 'Folk berre møter opp', en: 'People just turn up' },
    sharedPlaces: { nb: 'Felles plasser', nn: 'Felles plassar', en: 'Shared places' },
    sharedPlacesHint: { nb: 'Alle i samme kø', nn: 'Alle i same kø', en: 'Everyone in the same queue' },
    quotas: { nb: 'Kvoter', nn: 'Kvotar', en: 'Quotas' },
    quotasHint: {
        nb: 'Plasser holdes av til ulike grupper',
        nn: 'Plassar blir haldne av til ulike grupper',
        en: 'Places are kept for different groups',
    },
    variants: { nb: 'Varianter', nn: 'Variantar', en: 'Variants' },
    variantsHint: {
        nb: 'Folk velger, for eksempel med eller uten VIP',
        nn: 'Folk vel, til dømes med eller utan VIP',
        en: 'People choose, for example with or without VIP',
    },
    someoneRegistered: { nb: 'Noen er påmeldt', nn: 'Nokon er påmeld', en: 'Someone is registered' },
    someoneInOtherVariant: {
        nb: 'Noen er påmeldt en annen variant',
        nn: 'Nokon er påmeld ein annan variant',
        en: 'Someone is registered in another variant',
    },
    someoneInOtherQuota: {
        nb: 'Noen er påmeldt en annen kvote',
        nn: 'Nokon er påmeld ein annan kvote',
        en: 'Someone is registered in another quota',
    },
    addVariant: { nb: 'Legg til variant', nn: 'Legg til variant', en: 'Add a variant' },
    variantName: { nb: 'Navn på varianten', nn: 'Namn på varianten', en: 'Name of the variant' },
    variantHasRegistrants: {
        nb: 'Varianten har påmeldte',
        nn: 'Varianten har påmelde',
        en: 'People are registered in the variant',
    },
    removeVariant: { nb: 'Fjern varianten', nn: 'Fjern varianten', en: 'Remove the variant' },
    registrationType: { nb: 'Påmeldingstype', nn: 'Påmeldingstype', en: 'Type of registration' },
    list: { nb: 'Liste', nn: 'Liste', en: 'List' },
    listHint: {
        nb: 'Plassene fylles i den rekkefølgen folk melder seg på',
        nn: 'Plassane blir fylte i den rekkjefølgja folk melder seg på',
        en: 'The places are filled in the order people register',
    },
    slots: { nb: 'Tidsluker', nn: 'Tidsluker', en: 'Time slots' },
    slotsHint: {
        nb: 'Hver får sin egen tid, for eksempel til et intervju',
        nn: 'Kvar får si eiga tid, til dømes til eit intervju',
        en: 'Each person gets a time of their own, for example for an interview',
    },
    registrationOpens: { nb: 'Påmelding åpner', nn: 'Påmelding opnar', en: 'Registration opens' },
    registrationCloses: { nb: 'Påmelding stenger', nn: 'Påmelding stengjer', en: 'Registration closes' },
    registrationInfo: {
        nb: 'Kort info over påmeldingen, for eksempel når de skal møte',
        nn: 'Kort info over påmeldinga, til dømes når dei skal møte',
        en: 'Short info above the registration, for example when to meet',
    },

    addQuota: { nb: 'Legg til kvote', nn: 'Legg til kvote', en: 'Add a quota' },
    splitIntoQuotas: {
        nb: 'Del varianten i kvoter',
        nn: 'Del varianten i kvotar',
        en: 'Split the variant into quotas',
    },
    quotaName: { nb: 'Navn på kvoten', nn: 'Namn på kvoten', en: 'Name of the quota' },
    numberOfPlaces: { nb: 'Antall plasser', nn: 'Talet på plassar', en: 'Number of places' },
    onePerSlot: { nb: 'Én per tidsluke', nn: 'Éin per tidsluke', en: 'One per time slot' },
    placesOnePerSlot: (places: number) => ({
        nb: `${places}, én per tidsluke`,
        nn: `${places}, éin per tidsluke`,
        en: `${places}, one per time slot`,
    }),
    countRegistered: (count: number) => ({
        nb: `${count} påmeldt`,
        nn: `${count} ${count === 1 ? 'påmeld' : 'påmelde'}`,
        en: `${count} registered`,
    }),
    changeWho: { nb: 'Endre hvem', nn: 'Endre kven', en: 'Change who' },
    removeQuota: { nb: 'Fjern kvoten', nn: 'Fjern kvoten', en: 'Remove the quota' },
    quotaHasRegistrants: {
        nb: 'Kvoten har påmeldte',
        nn: 'Kvoten har påmelde',
        en: 'People are registered in the quota',
    },
    movedOnSave: (count: number) => ({
        nb: `Når du lagrer, flyttes ${count} til neste kvote de kan melde seg på, eller til ventelisten.`,
        nn: `Når du lagrar, blir ${count} flytta til neste kvote dei kan melde seg på, eller til ventelista.`,
        en: `When you save, ${count} will be moved to the next quota they can register in, or to the waiting list.`,
    }),
    filledNext: { nb: '↓ Fylles deretter', nn: '↓ Blir fylt deretter', en: '↓ Filled next' },
    onceFull: { nb: '↓ Når alt er fullt', nn: '↓ Når alt er fullt', en: '↓ When everything is full' },
    waiting: (count: number) => ({ nb: `${count} venter`, nn: `${count} ventar`, en: `${count} waiting` }),
    fewerSlotsThanPlaces: ({ places, slots }: { places: number, slots: number }) => ({
        nb: `Kvotene har ${places} plasser, men det er bare ${slotsInWords(slots).nb}.`,
        nn: `Kvotane har ${places} plassar, men det er berre ${slotsInWords(slots).nn}.`,
        en: `The quotas have ${places} places, but the number of time slots is only ${slots}.`,
    }),
    slotsSharedOut: ({ places, slots }: { places: number, slots: number }) => ({
        nb: `${places} av ${slotsInWords(slots).nb} er delt ut på kvotene.`,
        nn: `${places} av ${slotsInWords(slots).nn} er delte ut på kvotane.`,
        en: `${places} of ${slotsInWords(slots).en} shared out between the quotas.`,
    }),

    nothingToPay: {
        nb: 'Arrangementet har ikke påmelding, så det er ingenting å betale for.',
        nn: 'Arrangementet har ikkje påmelding, så det er ingenting å betale for.',
        en: 'The event has no registration, so there is nothing to pay for.',
    },
    accountPaidInto: { nb: 'Konto pengene går til', nn: 'Konto pengane går til', en: 'Account the money goes to' },
    variantCostsMoney: (variant: string) => ({
        nb: `${variant} koster penger`,
        nn: `${variant} kostar pengar`,
        en: `${variant} costs money`,
    }),
    registrationCostsMoney: {
        nb: 'Påmeldingen koster penger',
        nn: 'Påmeldinga kostar pengar',
        en: 'The registration costs money',
    },
    priceInKroner: { nb: 'Pris i kroner', nn: 'Pris i kroner', en: 'Price in kroner' },
    paymentOpens: { nb: 'Betaling åpner', nn: 'Betaling opnar', en: 'Payment opens' },
    paymentDeadline: { nb: 'Betalingsfrist', nn: 'Betalingsfrist', en: 'Payment deadline' },
    requeueUnpaid: {
        nb: 'Flytt ubetalte bakerst på ventelisten',
        nn: 'Flytt ubetalte bakarst på ventelista',
        en: 'Move those who have not paid to the end of the waiting list',
    },

    payment: { nb: 'Betaling', nn: 'Betaling', en: 'Payment' },
    price: { nb: 'Pris', nn: 'Pris', en: 'Price' },
    paymentStart: { nb: 'Betalingsstart', nn: 'Betalingsstart', en: 'Payment opens' },
    paymentEnd: { nb: 'Betalingsslutt', nn: 'Betalingsslutt', en: 'Payment closes' },
    paid: { nb: 'Betalt', nn: 'Betalt', en: 'Paid' },
    notPaid: { nb: 'Ikke betalt', nn: 'Ikkje betalt', en: 'Not paid' },
    payNow: { nb: 'Betal nå', nn: 'Betal no', en: 'Pay now' },
    paymentOver: {
        nb: 'Betalingsperioden er over. Ta kontakt med arrangørene.',
        nn: 'Betalingsperioden er over. Ta kontakt med arrangørane.',
        en: 'The payment period is over. Contact the organisers.',
    },
    paidOncePlaced: {
        nb: 'Du står på ventelisten og betaler når du får plass.',
        nn: 'Du står på ventelista og betaler når du får plass.',
        en: 'You are on the waiting list and pay when you get a place.',
    },
    paidAfterRegistering: {
        nb: 'Betales etter påmelding.',
        nn: 'Blir betalt etter påmelding.',
        en: 'Paid after registering.',
    },
    requeuedAfterDeadline: {
        nb: 'Er plassen ikke betalt innen fristen, kan du bli flyttet bakerst på ventelisten.',
        nn: 'Er plassen ikkje betalt innan fristen, kan du bli flytta bakarst på ventelista.',
        en: 'If the place is not paid for by the deadline, you can be moved to the end of the waiting list.',
    },
    requeuedNow: {
        nb: 'Plassen er ikke betalt. Står noen på ventelisten, kan du bli flyttet bakerst på den.',
        nn: 'Plassen er ikkje betalt. Står nokon på ventelista, kan du bli flytta bakarst på ho.',
        en: 'The place is not paid for. If anyone is on the waiting list, you can be moved to the end of it.',
    },

    you: { nb: 'Deg', nn: 'Deg', en: 'You' },
} satisfies Texts
