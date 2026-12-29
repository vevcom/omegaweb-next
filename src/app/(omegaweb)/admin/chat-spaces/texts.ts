import type { Texts } from '@/lib/languages'

export const texts = {
    chatSpaces: { nb: 'Chatområder', nn: 'Chatområde', en: 'Chat spaces' },
    whatTheyAre: {
        nb: 'Chatområder som ikke er en komités. Hvert område styres av dem som velges til det, som bestemmer '
            + 'rommene og medlemmene. Komiteenes chatområder styres fra komiteens egen side.',
        nn: 'Chatområde som ikkje høyrer til ein komité. Kvart område blir styrt av dei som blir valde til det, og dei '
            + 'bestemmer romma og medlemmene. Chatområda til komiteane blir styrte frå sida til kvar komité.',
        en: 'Chat spaces that do not belong to a committee. Each space is run by those chosen for it, who decide '
            + 'its rooms and members. The chat spaces of the committees are run from the page of each committee.',
    },
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    runBy: { nb: 'Styres av', nn: 'Blir styrt av', en: 'Run by' },
    members: { nb: 'Medlemmer', nn: 'Medlemmer', en: 'Members' },
    nobodyYet: { nb: 'Ingen ennå', nn: 'Ingen enno', en: 'Nobody yet' },

    whatThoseWhoRunItDo: {
        nb: 'De som styrer chatområdet bestemmer rommene og medlemmene her, og kan fjerne meldinger og feste dem '
            + 'i rommene. De er selv med i chatområdet.',
        nn: 'Dei som styrer chatområdet, bestemmer romma og medlemmene her, og kan fjerne meldingar og feste dei '
            + 'i romma. Dei er sjølve med i chatområdet.',
        en: 'Those who run the chat space decide its rooms and members here, and can remove messages and pin them '
            + 'in the rooms. They are in the chat space themselves.',
    },
    chooseWhoRunsIt: { nb: 'Velg hvem som styrer', nn: 'Vel kven som styrer', en: 'Choose who runs it' },
    nobodyRunsIt: {
        nb: 'Ingen styrer chatområdet ennå.',
        nn: 'Ingen styrer chatområdet enno.',
        en: 'Nobody runs the chat space yet.',
    },
    newToRunIt: { nb: 'Nye som styrer', nn: 'Nye som styrer', en: 'New people to run it' },
    runsIt: { nb: 'Styrer', nn: 'Styrer', en: 'Runs it' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
} satisfies Texts
