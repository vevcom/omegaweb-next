import type { Texts } from '@/lib/languages'

export const texts = {
    noUser: { nb: 'Ingen bruker er valgt', nn: 'Ingen brukar er vald', en: 'No user is chosen' },
    noteTooLong: {
        nb: 'Merknader kan ha maks 200 tegn',
        nn: 'Merknader kan ha maks 200 teikn',
        en: 'Notes can have at most 200 characters',
    },

    noQuotaOpen: {
        nb: 'Ingen av kvotene på arrangementet er åpne for deg.',
        nn: 'Ingen av kvotane på arrangementet er opne for deg.',
        en: 'None of the quotas of the event are open to you.',
    },
    seatRequired: (linkedEvent: string) => ({
        nb: `Du må ha plass på ${linkedEvent} for å melde deg på. En plass på ventelisten holder ikke.`,
        nn: `Du må ha plass på ${linkedEvent} for å melde deg på. Ein plass på ventelista held ikkje.`,
        en: `You need a place at ${linkedEvent} to register. Being on its waiting list is not enough.`,
    }),
    mayNotRegister: {
        nb: 'Du kan ikke melde deg på dette arrangementet.',
        nn: 'Du kan ikkje melde deg på dette arrangementet.',
        en: 'You cannot register for this event.',
    },
    tooManyDots: {
        nb: 'Du har for mange prikker til å melde deg på arrangementer.',
        nn: 'Du har for mange prikkar til å melde deg på arrangement.',
        en: 'You have too many dots to register for events.',
    },
    noRegistration: {
        nb: 'Arrangementet har ikke påmelding.',
        nn: 'Arrangementet har ikkje påmelding.',
        en: 'The event has no registration.',
    },
    registrationClosed: {
        nb: 'Påmeldingen er stengt.',
        nn: 'Påmeldinga er stengd.',
        en: 'Registration is closed.',
    },
    registrationNotOpen: {
        nb: 'Påmeldingen har ikke åpnet ennå.',
        nn: 'Påmeldinga har ikkje opna enno.',
        en: 'Registration has not opened yet.',
    },
    delayedByDots: (opensAt: string) => ({
        nb: `Du har prikker og kan derfor først melde deg på ${opensAt}.`,
        nn: `Du har prikkar og kan derfor først melde deg på ${opensAt}.`,
        en: `You have dots, so you cannot register before ${opensAt}.`,
    }),
    alreadyRegistered: {
        nb: 'Brukeren er allerede påmeldt denne varianten av arrangementet.',
        nn: 'Brukaren er allereie påmeld denne varianten av arrangementet.',
        en: 'The user is already registered for this variant of the event.',
    },
    seatedInOtherVariant: {
        nb: 'Brukeren har allerede plass i en annen variant av arrangementet.',
        nn: 'Brukaren har allereie plass i ein annan variant av arrangementet.',
        en: 'The user already has a place in another variant of the event.',
    },
    eventFull: { nb: 'Arrangementet er fullt.', nn: 'Arrangementet er fullt.', en: 'The event is full.' },
    severalVariants: {
        nb: 'Arrangementet har flere varianter. Velg én.',
        nn: 'Arrangementet har fleire variantar. Vel éin.',
        en: 'The event has several variants. Choose one.',
    },
    variantOfOtherEvent: {
        nb: 'Varianten hører ikke til arrangementet.',
        nn: 'Varianten høyrer ikkje til arrangementet.',
        en: 'The variant does not belong to the event.',
    },

    binding: {
        nb: 'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.',
        nn: 'Påmeldinga er bindande. Ta kontakt med arrangørane om du ikkje kan kome.',
        en: 'The registration is binding. Contact the organisers if you cannot come.',
    },
    deregistrationClosed: {
        nb: 'Du kan ikke melde deg av etter påmeldingsfristen. Ta kontakt med arrangørene.',
        nn: 'Du kan ikkje melde deg av etter påmeldingsfristen. Ta kontakt med arrangørane.',
        en: 'You cannot deregister after the registration deadline. Contact the organisers.',
    },
    changesClosed: {
        nb: 'Kan ikke endre påmelding etter påmeldingsfristen.',
        nn: 'Kan ikkje endre påmelding etter påmeldingsfristen.',
        en: 'A registration cannot be changed after the registration deadline.',
    },

    noSlots: {
        nb: 'Varianten har ikke tidsluker.',
        nn: 'Varianten har ikkje tidsluker.',
        en: 'The variant has no time slots.',
    },
    slotOfOtherVariant: {
        nb: 'Tidsluken hører ikke til varianten.',
        nn: 'Tidsluka høyrer ikkje til varianten.',
        en: 'The time slot does not belong to the variant.',
    },
    slotTaken: {
        nb: 'Tidsluken er tatt. Velg en annen.',
        nn: 'Tidsluka er teken. Vel ei anna.',
        en: 'The time slot is taken. Choose another one.',
    },
    mustPickSlot: {
        nb: 'Det er ledige tidsluker. Velg en av dem.',
        nn: 'Det er ledige tidsluker. Vel ei av dei.',
        en: 'There are free time slots. Choose one of them.',
    },
    waitingListOnly: {
        nb: 'Ingen av kvotene med ledig plass er åpne for deg, så du kan bare stå på venteliste.',
        nn: 'Ingen av kvotane med ledig plass er opne for deg, så du kan berre stå på venteliste.',
        en: 'None of the quotas with a free place are open to you, so you can only be on the waiting list.',
    },
    noSlotToSwitch: {
        nb: 'Påmeldingen har ingen tidsluke å bytte.',
        nn: 'Påmeldinga har inga tidsluke å byte.',
        en: 'The registration has no time slot to change.',
    },
    slotSwitchClosed: {
        nb: 'Tidsluken kan bare byttes mens påmeldingen er åpen.',
        nn: 'Tidsluka kan berre bytast medan påmeldinga er open.',
        en: 'The time slot can only be changed while registration is open.',
    },
    noSlotFree: { nb: 'Ingen tidsluke er ledig.', nn: 'Inga tidsluke er ledig.', en: 'No time slot is free.' },

    quotaOfOtherVariant: {
        nb: 'Kvoten hører ikke til varianten.',
        nn: 'Kvoten høyrer ikkje til varianten.',
        en: 'The quota does not belong to the variant.',
    },
    quotaFull: { nb: 'Kvoten er full.', nn: 'Kvoten er full.', en: 'The quota is full.' },
    takenBackByQuota: {
        nb: 'En kvote foran har ledig plass og tar påmeldingen tilbake. Fyll den plassen først.',
        nn: 'Ein kvote framfor har ledig plass og tek påmeldinga tilbake. Fyll den plassen først.',
        en: 'An earlier quota has a free place and takes the registration back. Fill that place first.',
    },
    tooManyPaid: {
        nb: 'Flere har betalt for plassen sin i kvoten enn plassene den får. Flytt eller meld av noen av dem først.',
        nn: 'Fleire har betalt for plassen sin i kvoten enn plassane han får. Flytt eller meld av nokre av dei først.',
        en: 'More people have paid for their place in the quota than the places it gets. '
            + 'Move or deregister some of them first.',
    },
    noPlaceInVariant: {
        nb: 'Påmeldingen har ikke plass i varianten.',
        nn: 'Påmeldinga har ikkje plass i varianten.',
        en: 'The registration has no place in the variant.',
    },
    nowhere: {
        nb: 'Påmeldingen hører verken til en kvote eller en venteliste.',
        nn: 'Påmeldinga høyrer verken til ein kvote eller ei venteliste.',
        en: 'The registration belongs to neither a quota nor a waiting list.',
    },
    noPayment: {
        nb: 'Denne varianten tar ikke betaling.',
        nn: 'Denne varianten tek ikkje betaling.',
        en: 'This variant does not take payment.',
    },
    userNotRegistered: {
        nb: 'Denne brukeren er ikke påmeldt arrangementet.',
        nn: 'Denne brukaren er ikkje påmeld arrangementet.',
        en: 'This user is not registered for the event.',
    },
    onlySlotsFinished: {
        nb: 'Bare oppmøtet til en variant med tidsluker fullføres.',
        nn: 'Berre oppmøtet til ein variant med tidsluker blir fullført.',
        en: 'Attendance can only be completed for a variant with time slots.',
    },
} satisfies Texts
