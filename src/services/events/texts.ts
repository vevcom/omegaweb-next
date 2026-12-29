import type { Texts } from '@/lib/languages'

export const texts = {
    ordinary: { nb: 'Arrangement', nn: 'Arrangement', en: 'Event' },
    companyPresentation: { nb: 'Bedriftspresentasjon', nn: 'Bedriftspresentasjon', en: 'Company presentation' },
    speedInterview: { nb: 'Speedintervju', nn: 'Speedintervju', en: 'Speed interview' },

    startsAfterEnd: {
        nb: 'Arrangementet må jo starte før det slutter',
        nn: 'Arrangementet må jo starte før det sluttar',
        en: 'The event has to start before it ends',
    },
    chooseAdministrators: {
        nb: 'Du må velge hvem som kan administrere arrangementet',
        nn: 'Du må velje kven som kan administrere arrangementet',
        en: 'You must choose who can administer the event',
    },
    chooseHostOrAdministrators: {
        nb: 'Velg hvem som arrangerer eller kan administrere arrangementet',
        nn: 'Vel kven som arrangerer eller kan administrere arrangementet',
        en: 'Choose who organises or can administer the event',
    },
    waitingListWithoutRegistration: {
        nb: 'Kan ikke ha venteliste uten påmelding',
        nn: 'Kan ikkje ha venteliste utan påmelding',
        en: 'There cannot be a waiting list without registration',
    },
    bindingWithoutRegistration: {
        nb: 'Kan ikke ha bindende påmelding uten påmelding',
        nn: 'Kan ikkje ha bindande påmelding utan påmelding',
        en: 'There cannot be a binding registration without registration',
    },
    paymentWithoutRegistration: {
        nb: 'Kan ikke ta betaling uten påmelding',
        nn: 'Kan ikkje ta betaling utan påmelding',
        en: 'Payment cannot be taken without registration',
    },
    timeBeforeRegistration: {
        nb: 'Sett når arrangementet er før det tar påmelding, så tidslukene kan legges etter det.',
        nn: 'Set når arrangementet er før det tek påmelding, så tidslukene kan leggjast etter det.',
        en: 'Set when the event is before it takes registration, so that the time slots can follow it.',
    },
    onlyGroupAccounts: {
        nb: 'Et arrangement kan bare knyttes til en gruppekonto.',
        nn: 'Eit arrangement kan berre knytast til ein gruppekonto.',
        en: 'An event can only be linked to a group account.',
    },
    seenThroughQuotas: {
        nb: 'Arrangementet er bare synlig for dem som kan melde seg på, så det må ha minst én kvote. En '
            + 'kvote uten plasser holder.',
        nn: 'Arrangementet er berre synleg for dei som kan melde seg på, så det må ha minst éin kvote. Ein '
            + 'kvote utan plassar held.',
        en: 'The event is only visible to those who can register, so it must have at least one quota. A '
            + 'quota without places is enough.',
    },
    savedSince: {
        nb: 'Arrangementet er lagret etter at skjemaet ble lastet. Trykk «Forkast» for å få det slik det er '
            + 'lagret nå, og gjør så endringene dine på nytt.',
        nn: 'Arrangementet er lagra etter at skjemaet vart lasta. Trykk «Forkast» for å få det slik det er '
            + 'lagra no, og gjer så endringane dine på nytt.',
        en: 'The event has been saved since the form was loaded. Press "Discard" to get it as it is saved '
            + 'now, and then make your changes again.',
    },
    hasPayments: {
        nb: 'Arrangementet har betalte påmeldinger eller betalinger under behandling. Meld av deltakerne '
            + 'først, så de får pengene tilbake.',
        nn: 'Arrangementet har betalte påmeldingar eller betalingar under behandling. Meld av deltakarane '
            + 'først, så dei får pengane tilbake.',
        en: 'The event has paid registrations or payments being processed. Deregister the participants '
            + 'first, so that they get their money back.',
    },
    placedInOtherVariant: {
        nb: 'Noen som er plassert, fikk plass i en annen variant og står ikke lenger her. Plasser dem på nytt.',
        nn: 'Nokre som er plasserte, fekk plass i ein annan variant og står ikkje lenger her. Plasser dei '
            + 'på nytt.',
        en: 'Someone you placed got a place in another variant and is no longer here. Place them again.',
    },
    quotasTooSmall: {
        nb: 'Kvotene har ikke plass til alle slik de er plassert. Endre plassene i kvotene, eller plasser '
            + 'dem på nytt.',
        nn: 'Kvotane har ikkje plass til alle slik dei er plasserte. Endre plassane i kvotane, eller '
            + 'plasser dei på nytt.',
        en: 'The quotas do not have room for everyone as they are placed. Change the places of the quotas, '
            + 'or place them again.',
    },
    waitingWithSlotFree: {
        nb: 'Noen er satt på ventelisten, men har en ledig plass i en tidsluke. Plasser dem der.',
        nn: 'Nokre er sette på ventelista, men har ein ledig plass i ei tidsluke. Plasser dei der.',
        en: 'Someone is put on the waiting list, but has a free place in a time slot. Place them there.',
    },

    onlyOwnPresentations: {
        nb: 'Du kan bare koble til en bedriftspresentasjon du administrerer.',
        nn: 'Du kan berre kople til ein bedriftspresentasjon du administrerer.',
        en: 'You can only link to a company presentation you administer.',
    },
    onlyInterviewsLinked: {
        nb: 'Bare et speedintervju kobles til en bedriftspresentasjon.',
        nn: 'Berre eit speedintervju blir kopla til ein bedriftspresentasjon.',
        en: 'Only a speed interview is linked to a company presentation.',
    },
    onlyInterviewsRequireSeat: {
        nb: 'Bare et speedintervju kan kreve plass på en bedriftspresentasjon.',
        nn: 'Berre eit speedintervju kan krevje plass på ein bedriftspresentasjon.',
        en: 'Only a speed interview can require a place at a company presentation.',
    },
    alreadyLinked: {
        nb: 'Bedriftspresentasjonen har allerede et speedintervju.',
        nn: 'Bedriftspresentasjonen har allereie eit speedintervju.',
        en: 'The company presentation already has a speed interview.',
    },
    justLinked: {
        nb: 'Et speedintervju ble koblet til bedriftspresentasjonen i det samme. Prøv igjen.',
        nn: 'Eit speedintervju vart kopla til bedriftspresentasjonen i det same. Prøv igjen.',
        en: 'A speed interview was linked to the company presentation at the same moment. Try again.',
    },

    timeMissing: {
        nb: 'Sett når arrangementet starter og slutter.',
        nn: 'Set når arrangementet startar og sluttar.',
        en: 'Set when the event starts and ends.',
    },
    locationMissing: {
        nb: 'Sett hvor arrangementet er.',
        nn: 'Set kvar arrangementet er.',
        en: 'Set where the event is.',
    },
    seenByNoOne: {
        nb: 'Bare de som kan melde seg på ser arrangementet, men det har ingen kvoter.',
        nn: 'Berre dei som kan melde seg på ser arrangementet, men det har ingen kvotar.',
        en: 'Only those who can register see the event, but it has no quotas.',
    },
    administratorsMissing: {
        nb: 'Velg hvem som kan administrere arrangementet.',
        nn: 'Vel kven som kan administrere arrangementet.',
        en: 'Choose who can administer the event.',
    },
    accountMissing: {
        nb: 'Arrangementet tar betaling, men er ikke knyttet til en konto.',
        nn: 'Arrangementet tek betaling, men er ikkje knytt til ein konto.',
        en: 'The event takes payment, but is not linked to an account.',
    },
    registrationPeriodMissing: {
        nb: 'Påmeldingsperioden må settes.',
        nn: 'Påmeldingsperioden må setjast.',
        en: 'The registration period must be set.',
    },
    registrationEndsBeforeStart: {
        nb: 'Påmeldingen slutter før den starter.',
        nn: 'Påmeldinga sluttar før ho startar.',
        en: 'The registration ends before it starts.',
    },
    registrationEndsAfterEventStart: {
        nb: 'Påmeldingen slutter etter at arrangementet har startet.',
        nn: 'Påmeldinga sluttar etter at arrangementet har starta.',
        en: 'The registration ends after the event has started.',
    },
    placesMissing: { nb: 'Ingen plasser er satt.', nn: 'Ingen plassar er sette.', en: 'No places are set.' },
    priceMissing: { nb: 'Prisen mangler.', nn: 'Prisen manglar.', en: 'The price is missing.' },
    paymentPeriodMissing: {
        nb: 'Betalingsperioden må settes.',
        nn: 'Betalingsperioden må setjast.',
        en: 'The payment period must be set.',
    },
    paymentEndsBeforeStart: {
        nb: 'Betalingen slutter før den starter.',
        nn: 'Betalinga sluttar før ho startar.',
        en: 'The payment ends before it starts.',
    },
    paymentEndsBeforeRegistration: {
        nb: 'Betalingsfristen er før påmeldingen stenger.',
        nn: 'Betalingsfristen er før påmeldinga stengjer.',
        en: 'The payment deadline is before the registration closes.',
    },
    presentationNotReady: {
        nb: 'Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.',
        nn: 'Påmeldinga krev plass på ein presentasjon som ikkje er klar for påmelding.',
        en: 'The registration requires a place at a presentation that is not ready for registration.',
    },
    presentationNotPublished: {
        nb: 'Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.',
        nn: 'Påmeldinga krev plass på bedriftspresentasjonen, som ikkje er publisert.',
        en: 'The registration requires a place at the company presentation, which is not published.',
    },
    presentationWithoutRegistration: {
        nb: 'Påmeldingen krever plass på bedriftspresentasjonen, som ikke tar påmelding.',
        nn: 'Påmeldinga krev plass på bedriftspresentasjonen, som ikkje tek påmelding.',
        en: 'The registration requires a place at the company presentation, which does not take registration.',
    },

    seenByEveryone: { nb: 'Alle', nn: 'Alle', en: 'Everyone' },
    seenByRegistrable: {
        nb: 'Alle som kan melde seg på',
        nn: 'Alle som kan melde seg på',
        en: 'Everyone who can register',
    },

    underAMinute: { nb: 'Under ett minutt', nn: 'Under eitt minutt', en: 'Less than a minute' },
    hoursAndMinutes: ({ hours, minutes }: { hours: number, minutes: number }) => ({
        nb: `${hours} t ${minutes} min`,
        nn: `${hours} t ${minutes} min`,
        en: `${hours} h ${minutes} min`,
    }),
    daysAndHours: ({ days, hours }: { days: number, hours: number }) => ({
        nb: `${days} d ${hours} t`,
        nn: `${days} d ${hours} t`,
        en: `${days} d ${hours} h`,
    }),
} satisfies Texts
