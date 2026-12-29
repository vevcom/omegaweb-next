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

    location: { nb: 'Sted', nn: 'Stad', en: 'Place' },
    start: { nb: 'Start', nn: 'Start', en: 'Start' },
    end: { nb: 'Slutt', nn: 'Slutt', en: 'End' },
    company: { nb: 'Bedrift', nn: 'Bedrift', en: 'Company' },
    belongsTo: { nb: 'Hører til', nn: 'Høyrer til', en: 'Belongs to' },
    map: { nb: 'Kart', nn: 'Kart', en: 'Map' },
    notification: { nb: 'Varsling', nn: 'Varsling', en: 'Notification' },
    notifyRegistered: {
        nb: 'Varsle de påmeldte om endringen',
        nn: 'Varsle dei påmelde om endringa',
        en: 'Notify those registered of the change',
    },
    notifyRegisteredHint: {
        nb: 'Endrer du tid eller sted, bør de som er meldt på få beskjed. De får varselet i kanalen for '
            + 'viktig informasjon om arrangementet.',
        nn: 'Endrar du tid eller stad, bør dei som er melde på få beskjed. Dei får varselet i kanalen for '
            + 'viktig informasjon om arrangementet.',
        en: 'If you change the time or place, those registered should be told. They get the notification in '
            + 'the channel for important information about the event.',
    },
    severalVariants: {
        nb: 'Plass i flere varianter',
        nn: 'Plass i fleire variantar',
        en: 'Places in several variants',
    },
    lastSaved: { nb: 'Sist lagret', nn: 'Sist lagra', en: 'Last saved' },
    seatRequired: {
        nb: 'Påmelding krever plass på presentasjonen',
        nn: 'Påmelding krev plass på presentasjonen',
        en: 'Registration requires a place at the presentation',
    },

    mapType: { nb: 'Karttype', nn: 'Karttype', en: 'Type of map' },
    noMap: { nb: 'Uten kart', nn: 'Utan kart', en: 'No map' },
    mazeMapHint: {
        nb: 'Velg et sted i MazeMap og lim inn den fulle lenken fra delingsmenyen.',
        nn: 'Vel ein stad i MazeMap og lim inn den fulle lenkja frå delingsmenyen.',
        en: 'Choose a place in MazeMap and paste the full link from the sharing menu.',
    },
    mazeMapLink: { nb: 'MazeMap-lenke', nn: 'MazeMap-lenkje', en: 'MazeMap link' },
    findCoordinates: {
        nb: 'Finn koordinater i Google Maps',
        nn: 'Finn koordinatar i Google Maps',
        en: 'Find coordinates in Google Maps',
    },
    latitude: { nb: 'Breddegrad', nn: 'Breiddegrad', en: 'Latitude' },
    longitude: { nb: 'Lengdegrad', nn: 'Lengdegrad', en: 'Longitude' },
    previewMap: { nb: 'Forhåndsvis kart', nn: 'Førehandsvis kart', en: 'Preview the map' },

    noLinkedEvent: { nb: 'Ingen', nn: 'Ingen', en: 'None' },
    choose: { nb: 'Velg', nn: 'Vel', en: 'Choose' },
    switch: { nb: 'Bytt', nn: 'Byt', en: 'Change' },
    noneLinkable: {
        nb: 'Ingen kommende du administrerer er ledige.',
        nn: 'Ingen kommande du administrerer er ledige.',
        en: 'None of the upcoming ones you administer are available.',
    },
    draft: { nb: 'utkast', nn: 'utkast', en: 'draft' },

    whoSeesEvent: { nb: 'Hvem kan se arrangementet', nn: 'Kven kan sjå arrangementet', en: 'Who can see the event' },
    visibleTo: { nb: 'Synlig for', nn: 'Synleg for', en: 'Visible to' },
    whoRegisters: { nb: 'Hvem kan melde seg på', nn: 'Kven kan melde seg på', en: 'Who can register' },
    whoAdministratesEvent: {
        nb: 'Hvem kan administrere arrangementet',
        nn: 'Kven kan administrere arrangementet',
        en: 'Who can administer the event',
    },
    onlyEventAdmin: {
        nb: 'Uten grupper kan bare de med rettigheten EVENT_ADMIN administrere arrangementet.',
        nn: 'Utan grupper kan berre dei med løyvet EVENT_ADMIN administrere arrangementet.',
        en: 'Without groups, only those with the permission EVENT_ADMIN can administer the event.',
    },
    administratorsHidden: {
        nb: 'Du kan ikke se hvem som administrerer arrangementet.',
        nn: 'Du kan ikkje sjå kven som administrerer arrangementet.',
        en: 'You cannot see who administers the event.',
    },
    whoAdministrates: { nb: 'Hvem kan administrere', nn: 'Kven kan administrere', en: 'Who can administer' },
    outcome: { nb: 'Slik blir det', nn: 'Slik blir det', en: 'The result' },
    seenByEveryone: {
        nb: 'Alle, også de som ikke er logget inn.',
        nn: 'Alle, òg dei som ikkje er logga inn.',
        en: 'Everyone, also those who are not signed in.',
    },
    creatorOfDraft: {
        nb: 'Den som opprettet utkastet, til noen administrerer det',
        nn: 'Den som oppretta utkastet, til nokon administrerer det',
        en: 'The one who created the draft, until someone administers it',
    },
    companyUsers: { nb: 'Bedriftens brukere', nn: 'Brukarane til bedrifta', en: 'The users of the company' },
    eventAdmins: {
        nb: 'De med rettigheten EVENT_ADMIN',
        nn: 'Dei med løyvet EVENT_ADMIN',
        en: 'Those with the permission EVENT_ADMIN',
    },
    draftNotSeenYet: ({ company }: { company: boolean }) => ({
        nb: 'Arrangementet er et utkast, så bare de som administrerer det'
            + `${company ? ' og bedriftens brukere' : ''} ser det ennå.`,
        nn: 'Arrangementet er eit utkast, så berre dei som administrerer det'
            + `${company ? ' og brukarane til bedrifta' : ''} ser det enno.`,
        en: 'The event is a draft, so only those who administer it'
            + `${company ? ' and the users of the company' : ''} see it yet.`,
    }),
    changedUnderRegistration: {
        nb: 'Dette endres under Påmelding.',
        nn: 'Dette blir endra under Påmelding.',
        en: 'This is changed under Registration.',
    },
    mustSignIn: { nb: 'Må logge inn', nn: 'Må logge inn', en: 'Must sign in' },
    notSignedIn: { nb: 'Ikke innlogget', nn: 'Ikkje innlogga', en: 'Not signed in' },
    sees: { nb: 'Ser det', nn: 'Ser det', en: 'Sees it' },
    mayRegister: { nb: 'Kan melde seg på', nn: 'Kan melde seg på', en: 'Can register' },
    administrates: { nb: 'Administrerer', nn: 'Administrerer', en: 'Administers' },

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

    publishing: { nb: 'Publisering', nn: 'Publisering', en: 'Publishing' },
    isPublished: {
        nb: 'Arrangementet er publisert.',
        nn: 'Arrangementet er publisert.',
        en: 'The event is published.',
    },
    isDraft: ({ company }: { company: boolean }) => ({
        nb: `Arrangementet er et utkast som bare administratorene${company ? ' og bedriftens brukere' : ''} ser.`,
        nn: `Arrangementet er eit utkast som berre administratorane${company ? ' og brukarane til bedrifta' : ''} ser.`,
        en: `The event is a draft that only the administrators${company ? ' and the users of the company' : ''} see.`,
    }),
    missingBeforePublishing: {
        nb: 'Dette mangler før det kan publiseres:',
        nn: 'Dette manglar før det kan publiserast:',
        en: 'This is missing before it can be published:',
    },
    publish: { nb: 'Publiser', nn: 'Publiser', en: 'Publish' },
    unpublish: { nb: 'Avpubliser', nn: 'Avpubliser', en: 'Unpublish' },
    published: { nb: 'Publisert', nn: 'Publisert', en: 'Published' },
    deleteEvent: { nb: 'Slett arrangementet', nn: 'Slett arrangementet', en: 'Delete the event' },
    deleteEventHint: {
        nb: 'Arrangementet slettes med alle påmeldingene sine. Har noen betalt, må de meldes av først, så '
            + 'de får pengene tilbake.',
        nn: 'Arrangementet blir sletta med alle påmeldingane sine. Har nokon betalt, må dei meldast av '
            + 'først, så dei får pengane tilbake.',
        en: 'The event is deleted with all its registrations. If anyone has paid, they must be deregistered '
            + 'first, so that they get their money back.',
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

    findByName: { nb: 'Søk etter navn', nn: 'Søk etter namn', en: 'Search by name' },
    detailedView: { nb: 'Detaljert visning', nn: 'Detaljert vising', en: 'Detailed view' },
    move: { nb: 'Flytt', nn: 'Flytt', en: 'Move' },
    quota: { nb: 'Kvote', nn: 'Kvote', en: 'Quota' },
    email: { nb: 'E-post', nn: 'E-post', en: 'Email' },
    mobile: { nb: 'Mobil', nn: 'Mobil', en: 'Mobile' },
    allergies: { nb: 'Allergier', nn: 'Allergiar', en: 'Allergies' },
    dot: { nb: 'Prikk', nn: 'Prikk', en: 'Dot' },
    delete: { nb: 'Slett', nn: 'Slett', en: 'Delete' },
    unknown: { nb: 'Ukjent', nn: 'Ukjend', en: 'Unknown' },
    noSuchRegistrants: { nb: 'Ingen treff.', nn: 'Ingen treff.', en: 'No results.' },
    freeSlotFor: (name: string) => ({
        nb: `Ledig tidsluke for ${name}`,
        nn: `Ledig tidsluke for ${name}`,
        en: `Free time slot for ${name}`,
    }),

    registerUser: { nb: 'Meld på', nn: 'Meld på', en: 'Register' },
    registerGuest: { nb: 'Meld på gjesten', nn: 'Meld på gjesten', en: 'Register the guest' },
    member: { nb: 'Medlem', nn: 'Medlem', en: 'Member' },
    guestWithoutUser: { nb: 'Gjest uten bruker', nn: 'Gjest utan brukar', en: 'Guest without a user' },
    firstQuotaWithRoom: {
        nb: 'Første kvote med ledig plass',
        nn: 'Første kvote med ledig plass',
        en: 'First quota with a free place',
    },
    chooseFreeSlot: { nb: 'Velg en ledig tidsluke', nn: 'Vel ei ledig tidsluke', en: 'Choose a free time slot' },
    noFreeSlots: { nb: 'Ingen ledige, venteliste', nn: 'Ingen ledige, venteliste', en: 'None free, waiting list' },

    dotsForAbsentees: {
        nb: 'Gi prikker til de som ikke møtte opp',
        nn: 'Gi prikkar til dei som ikkje møtte opp',
        en: 'Give dots to those who did not turn up',
    },
    dotsForAbsence: {
        nb: 'Prikker for ikke å ha møtt opp',
        nn: 'Prikkar for ikkje å ha møtt opp',
        en: 'Dots for not having turned up',
    },
    noDotFor: (username: string) => ({
        nb: `Ikke gi prikk til ${username}`,
        nn: `Ikkje gi prikk til ${username}`,
        en: `Do not give a dot to ${username}`,
    }),
    noOneForDots: {
        nb: 'Ingen igjen å gi prikker til.',
        nn: 'Ingen igjen å gi prikkar til.',
        en: 'No one left to give dots to.',
    },
    dotsForEach: { nb: 'Antall prikker til hver', nn: 'Talet på prikkar til kvar', en: 'Number of dots for each' },
    reason: { nb: 'Grunn', nn: 'Grunn', en: 'Reason' },
    getsDots: { nb: 'Får prikker', nn: 'Får prikkar', en: 'Gets dots' },
    giveDotsTo: (count: number) => ({
        nb: `Gi prikker til ${count}`,
        nn: `Gi prikkar til ${count}`,
        en: `Give dots to ${count} ${count === 1 ? 'person' : 'people'}`,
    }),

    attended: { nb: 'Møtt', nn: 'Møtt', en: 'Attended' },
    markAttended: { nb: 'Møtt', nn: 'Møtt', en: 'Mark' },
    markAttendedOf: (name: string) => ({
        nb: `Møtt, ${name}`,
        nn: `Møtt, ${name}`,
        en: `Mark as attended, ${name}`,
    }),
    unmarkAttended: { nb: 'Fjern møtt', nn: 'Fjern møtt', en: 'Unmark' },
    unmarkAttendedOf: (name: string) => ({
        nb: `Fjern møtt, ${name}`,
        nn: `Fjern møtt, ${name}`,
        en: `Unmark as attended, ${name}`,
    }),
    hasAttended: { nb: ' – møtt', nn: ' – møtt', en: ' – attended' },
    hasNotAttended: { nb: ' – ikke møtt', nn: ' – ikkje møtt', en: ' – did not attend' },
    finished: { nb: 'Fullført', nn: 'Fullført', en: 'Completed' },
    attendanceFinished: (time: string) => ({
        nb: `Oppmøtet ble fullført ${time}. De som ikke er markert som møtt, kom ikke.`,
        nn: `Oppmøtet vart fullført ${time}. Dei som ikkje er markerte som møtt, kom ikkje.`,
        en: `The attendance was completed ${time}. Those not marked as attended did not come.`,
    }),
    reopenAttendance: { nb: 'Åpne oppmøtet igjen', nn: 'Opne oppmøtet igjen', en: 'Reopen the attendance' },
    finishAttendance: { nb: 'Fullfør oppmøtet', nn: 'Fullfør oppmøtet', en: 'Complete the attendance' },
    alreadyScanned: (name: string) => ({
        nb: `${name} var allerede registrert`,
        nn: `${name} var allereie registrert`,
        en: `${name} was already marked as attended`,
    }),
    scanned: (name: string) => ({
        nb: `${name} er registrert`,
        nn: `${name} er registrert`,
        en: `${name} is marked as attended`,
    }),
    scanHint: {
        nb: 'Skann Omega-ID-en til de som kommer. Gjester uten Omega-ID, og rettelser, tar du i listen over '
            + 'påmeldte.',
        nn: 'Skann Omega-ID-en til dei som kjem. Gjester utan Omega-ID, og rettingar, tek du i lista over '
            + 'påmelde.',
        en: 'Scan the Omega-ID of those who come. Guests without an Omega-ID, and corrections, are handled '
            + 'in the list of those registered.',
    },
    fromWaitingList: (count: number) => ({
        nb: `+ ${count} fra venteliste`,
        nn: `+ ${count} frå venteliste`,
        en: `+ ${count} from the waiting list`,
    }),

    countOf: (count: number, total: number) => ({
        nb: `${count} av ${total}`,
        nn: `${count} av ${total}`,
        en: `${count} of ${total}`,
    }),
    registrationsOverTime: { nb: 'Påmeldinger over tid', nn: 'Påmeldingar over tid', en: 'Registrations over time' },
    registrationsAndWaitingOverTime: {
        nb: 'Påmeldinger over tid, venteliste medregnet',
        nn: 'Påmeldingar over tid, venteliste medrekna',
        en: 'Registrations over time, waiting list included',
    },
    registeredFromTo: ({ waiting, total, from, to, places }: {
        waiting: boolean,
        total: number,
        from: string,
        to: string,
        places: number,
    }) => ({
        nb: `${waiting ? 'Påmeldte og ventende' : 'Påmeldte'}: ${total} fra ${from} til ${to}, med ${placeCount(places).nb}`,
        nn: `${waiting ? 'Påmelde og ventande' : 'Påmelde'}: ${total} frå ${from} til ${to}, med ${placeCount(places).nn}`,
        en: `${waiting ? 'Registered and waiting' : 'Registered'}: ${total} from ${from} to ${to}, `
            + `with ${placeCount(places).en}`,
    }),
    registrants: { nb: 'Påmeldte', nn: 'Påmelde', en: 'Registered' },
    registrationsPerHour: { nb: 'Påmeldinger per time', nn: 'Påmeldingar per time', en: 'Registrations per hour' },
    mostInOneHour: (highest: number) => ({
        nb: `Flest påmeldinger på én time var ${highest}`,
        nn: `Flest påmeldingar på éin time var ${highest}`,
        en: `The most registrations in one hour was ${highest}`,
    }),
    registrationsPerDay: { nb: 'Påmeldinger per dag', nn: 'Påmeldingar per dag', en: 'Registrations per day' },
    mostInOneDay: (highest: number) => ({
        nb: `Flest påmeldinger på én dag var ${highest}`,
        nn: `Flest påmeldingar på éin dag var ${highest}`,
        en: `The most registrations in one day was ${highest}`,
    }),
    registrationsPerWeek: { nb: 'Påmeldinger per uke', nn: 'Påmeldingar per veke', en: 'Registrations per week' },
    mostInOneWeek: (highest: number) => ({
        nb: `Flest påmeldinger på én uke var ${highest}`,
        nn: `Flest påmeldingar på éi veke var ${highest}`,
        en: `The most registrations in one week was ${highest}`,
    }),
    filledIn: { nb: 'Fylt på', nn: 'Fylt på', en: 'Full after' },
    notFull: { nb: 'Ikke fullt', nn: 'Ikkje fullt', en: 'Not full' },
    sinceRegistrationOpened: {
        nb: 'fra påmeldingen åpnet',
        nn: 'frå påmeldinga opna',
        en: 'from when registration opened',
    },
    noOneRegistered: { nb: 'Ingen er påmeldt ennå.', nn: 'Ingen er påmelde enno.', en: 'No one is registered yet.' },
    placeCount,
    attendance: { nb: 'Oppmøte', nn: 'Oppmøte', en: 'Attendance' },
    showAsTable: { nb: 'Vis som tabell', nn: 'Vis som tabell', en: 'Show as a table' },
    timeOfRegistration: { nb: 'Tidspunkt', nn: 'Tidspunkt', en: 'Time' },
    statisticsExplained: {
        nb: 'Regnet ut fra dem som fortsatt er påmeldt. De som har meldt seg av telles ikke, så plassene '
            + 'kan ha gått raskere enn det ser ut.',
        nn: 'Rekna ut frå dei som framleis er påmelde. Dei som har meldt seg av, blir ikkje talde, så '
            + 'plassane kan ha gått raskare enn det ser ut til.',
        en: 'Worked out from those who are still registered. Those who have deregistered are not counted, '
            + 'so the places may have gone faster than it seems.',
    },

    notify: { nb: 'Varsle', nn: 'Varsle', en: 'Notify' },
    paymentReminder: { nb: 'Betalingspåminnelse', nn: 'Betalingspåminning', en: 'Payment reminder' },
    paymentReminderExplained: {
        nb: 'Minner dem som har plass, men ikke har betalt, på å betale. Varselet går i kanalen for viktig '
            + 'informasjon om arrangementet.',
        nn: 'Minner dei som har plass, men ikkje har betalt, på å betale. Varselet går i kanalen for viktig '
            + 'informasjon om arrangementet.',
        en: 'Reminds those who have a place, but have not paid, to pay. The notification goes in the '
            + 'channel for important information about the event.',
    },
    reminderQueued: {
        nb: 'Påminnelsen er lagt i køen.',
        nn: 'Påminninga er lagd i køen.',
        en: 'The reminder has been added to the queue.',
    },
    newNotification: { nb: 'Nytt varsel', nn: 'Nytt varsel', en: 'New notification' },
    newNotificationExplained: {
        nb: 'Går i arrangementets egen kanal, til dem som abonnerer på varslinger om arrangementer.',
        nn: 'Går i den eigne kanalen til arrangementet, til dei som abonnerer på varslingar om arrangement.',
        en: "Goes in the event's own channel, to those who subscribe to notifications about events.",
    },
    allWhoCanRegister: {
        nb: 'Alle som kan melde seg på',
        nn: 'Alle som kan melde seg på',
        en: 'Everyone who can register',
    },
    thoseRegistered: { nb: 'De som er meldt på', nn: 'Dei som er melde på', en: 'Those who are registered' },
} satisfies Texts

function placeCount(places: number) {
    return {
        nb: `${places} ${places === 1 ? 'plass' : 'plasser'}`,
        nn: `${places} ${places === 1 ? 'plass' : 'plassar'}`,
        en: `${places} ${places === 1 ? 'place' : 'places'}`,
    }
}
