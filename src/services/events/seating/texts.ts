import type { Texts } from '@/lib/languages'

export const texts = {
    tooManyWishes: (max: number) => ({
        nb: `Du kan ønske deg maks ${max} personer`,
        nn: `Du kan ønske deg maks ${max} personar`,
        en: `You can ask to sit with at most ${max} people`,
    }),
    wishesClosed: {
        nb: 'Fristen for å sende ønsker er ute',
        nn: 'Fristen for å sende ønske er ute',
        en: 'The deadline for sending wishes has passed',
    },
    onlySeatedSendWishes: {
        nb: 'Bare de med plass på arrangementet kan sende ønsker',
        nn: 'Berre dei med plass på arrangementet kan sende ønske',
        en: 'Only those with a place at the event can send wishes',
    },
    onlySeatedWishedFor: {
        nb: 'Du kan bare ønske deg andre med plass på arrangementet',
        nn: 'Du kan berre ønske deg andre med plass på arrangementet',
        en: 'You can only ask to sit with others who have a place at the event',
    },
    deadlineInFuture: {
        nb: 'Fristen må være frem i tid',
        nn: 'Fristen må vere fram i tid',
        en: 'The deadline must be in the future',
    },
    deadlineRequired: {
        nb: 'Frist for ønsker må fylles ut',
        nn: 'Frist for ønske må fyllast ut',
        en: 'The deadline for wishes must be filled in',
    },
    tablesSavedByOther: {
        nb: 'Noen andre har lagret bordene siden du åpnet dem. Last inn siden på nytt.',
        nn: 'Nokon andre har lagra borda sidan du opna dei. Last inn sida på nytt.',
        en: 'Someone else has saved the tables since you opened them. Reload the page.',
    },
    noSuchPlace: {
        nb: 'Noen er plassert på en plass som ikke finnes',
        nn: 'Nokon er plassert på ein plass som ikkje finst',
        en: 'Someone is placed in a seat that does not exist',
    },
    placeAndGuestOnce: {
        nb: 'Hver plass og hver gjest kan bare brukes én gang',
        nn: 'Kvar plass og kvar gjest kan berre brukast éin gong',
        en: 'Each seat and each guest can only be used once',
    },
} satisfies Texts
