import type { Texts } from '@/lib/languages'

export const texts = {
    freezePeriods: {
        nb: 'Frysperioder for prikker',
        nn: 'Frysperiodar for prikkar',
        en: 'Dot freeze periods',
    },
    whatTheyAre: {
        nb: 'Dette er perioder der prikker ikke fjernes',
        nn: 'Dette er periodar der prikkar ikkje blir fjerna',
        en: 'These are periods in which dots are not removed',
    },
    howTheyCount: {
        nb: 'Tid inne i en frysperiode teller ikke mot hvor lenge en prikk varer. Utløpstider regnes ut på nytt '
            + 'hver gang prikker leses, så en frysperiode som legges til eller endres her påvirker også prikker '
            + 'som allerede er delt ut.',
        nn: 'Tid inne i ein frysperiode tel ikkje mot kor lenge ein prikk varer. Utløpstider blir rekna ut på nytt '
            + 'kvar gong prikkar blir lesne, så ein frysperiode som blir lagd til eller endra her, påverkar òg '
            + 'prikkar som allereie er delte ut.',
        en: 'Time inside a freeze period does not count towards how long a dot lasts. Expiry dates are recalculated '
            + 'every time the dots are shown, so adding or changing a freeze period here also affects dots that have '
            + 'already been given.',
    },
    noFreezePeriods: {
        nb: 'Ingen frysperioder er lagt inn',
        nn: 'Ingen frysperiodar er lagde inn',
        en: 'No freeze periods have been added',
    },

    start: { nb: 'Start', nn: 'Start', en: 'Start' },
    end: { nb: 'Slutt', nn: 'Slutt', en: 'End' },
    reason: { nb: 'Grunn', nn: 'Grunn', en: 'Reason' },
    status: { nb: 'Status', nn: 'Status', en: 'Status' },
    upcoming: { nb: 'Kommende', nn: 'Kommande', en: 'Upcoming' },
    active: { nb: 'Aktiv', nn: 'Aktiv', en: 'Active' },
    finished: { nb: 'Ferdig', nn: 'Ferdig', en: 'Finished' },

    newFreezePeriod: { nb: 'Ny frysperiode', nn: 'Ny frysperiode', en: 'New freeze period' },
    createFreezePeriod: { nb: 'Lag frysperiode', nn: 'Lag frysperiode', en: 'Create freeze period' },
    changeFreezePeriod: { nb: 'Endre frysperiode', nn: 'Endre frysperiode', en: 'Change freeze period' },
    delete: { nb: 'Slett', nn: 'Slett', en: 'Delete' },
} satisfies Texts
