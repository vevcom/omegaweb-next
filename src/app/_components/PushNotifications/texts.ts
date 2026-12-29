import type { Texts } from '@/lib/languages'

export const texts = {
    onThisDevice: {
        nb: 'Push-varsler på denne enheten',
        nn: 'Push-varsel på denne eininga',
        en: 'Push notifications on this device',
    },
    isUnsupported: {
        nb: 'Denne nettleseren støtter ikke push-varsler. Bruk en nyere versjon av Chrome, Firefox, Edge eller '
            + 'Safari for å få dem.',
        nn: 'Denne nettlesaren støttar ikkje push-varsel. Bruk ein nyare versjon av Chrome, Firefox, Edge eller '
            + 'Safari for å få dei.',
        en: 'This browser does not support push notifications. Use a newer version of Chrome, Firefox, Edge or '
            + 'Safari to get them.',
    },

    needsHomeScreen: {
        nb: 'På iPhone og iPad får du bare push-varsler når Omega er lagt til på Hjem-skjermen:',
        nn: 'På iPhone og iPad får du berre push-varsel når Omega er lagt til på heimeskjermen:',
        en: 'On iPhone and iPad you only get push notifications when Omega has been added to the Home Screen:',
    },
    openInSafari: {
        nb: 'Åpne denne siden i Safari.',
        nn: 'Opne denne sida i Safari.',
        en: 'Open this page in Safari.',
    },
    addToHomeScreen: {
        nb: 'Trykk på Del-knappen og velg «Legg til på Hjem-skjerm».',
        nn: 'Trykk på Del-knappen og vel «Legg til på Hjem-skjerm».',
        en: 'Tap the Share button and choose "Add to Home Screen".',
    },
    openFromHomeScreen: {
        nb: 'Åpne Omega fra ikonet på Hjem-skjermen, logg inn og kom tilbake hit.',
        nn: 'Opne Omega frå ikonet på heimeskjermen, logg inn og kom tilbake hit.',
        en: 'Open Omega from the icon on the Home Screen, sign in and come back here.',
    },

    isNotConfigured: {
        nb: 'Push-varsler er ikke satt opp på denne serveren ennå.',
        nn: 'Push-varsel er ikkje sette opp på denne tenaren enno.',
        en: 'Push notifications are not set up on this server yet.',
    },
    isBlocked: {
        nb: 'Du har blokkert varsler fra denne siden. Tillat varsler i nettleserens innstillinger for nettstedet, '
            + 'som du ofte finner ved hengelåsen i adressefeltet, og last siden på nytt. På iPhone og iPad finner '
            + 'du det under Innstillinger, Varslinger og Omega.',
        nn: 'Du har blokkert varsel frå denne sida. Tillat varsel i innstillingane nettlesaren har for nettstaden, '
            + 'som du ofte finn ved hengjelåsen i adressefeltet, og last inn sida på nytt. På iPhone og iPad finn '
            + 'du det under Innstillinger, Varslinger og Omega.',
        en: "You have blocked notifications from this site. Allow notifications in the browser's settings for the site, "
            + 'which are often found by the padlock in the address bar, and reload the page. On iPhone and iPad you '
            + 'will find this under Settings, Notifications and Omega.',
    },

    whyTurnOn: {
        nb: 'Skru på push-varsler for å få varslene rett på denne enheten, også når siden er lukket. Det '
            + 'skrus på for én enhet om gangen, så gjør det på hver mobil og datamaskin du vil ha dem på.',
        nn: 'Skru på push-varsel for å få varsla rett på denne eininga, òg når sida er lukka. Du '
            + 'skrur det på for éi eining om gongen, så gjer det på kvar mobil og datamaskin du vil ha dei på.',
        en: 'Turn on push notifications to get the notifications directly on this device, even when the page is closed. '
            + 'They are turned on for each device separately, so do this on every phone and computer where you want them.',
    },
    turnOn: { nb: 'Skru på push-varsler', nn: 'Skru på push-varsel', en: 'Turn on push notifications' },
    areOn: {
        nb: 'Push-varsler er på for denne enheten. Du får dem fra kanalene som har Push-varsel huket av i '
            + 'tabellen under. Logger du ut, skrus de av på denne enheten.',
        nn: 'Push-varsel er på for denne eininga. Du får dei frå kanalane som har Push-varsel huka av i '
            + 'tabellen under. Loggar du ut, blir dei skrudde av på denne eininga.',
        en: 'Push notifications are on for this device. You get them from the channels that have Push notification '
            + 'ticked in the table below. If you sign out, they are turned off on this device.',
    },
    turnOffHere: { nb: 'Skru av på denne enheten', nn: 'Skru av på denne eininga', en: 'Turn off on this device' },
    couldNotTurnOff: {
        nb: 'Kunne ikke skru av push-varsler. Prøv igjen.',
        nn: 'Kunne ikkje skru av push-varsel. Prøv igjen.',
        en: 'Could not turn off push notifications. Try again.',
    },
} satisfies Texts
