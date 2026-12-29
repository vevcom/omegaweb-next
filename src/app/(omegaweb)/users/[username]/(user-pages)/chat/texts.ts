import type { Texts } from '@/lib/languages'

export const texts = {
    chat: { nb: 'Chat', nn: 'Chat', en: 'Chat' },
    sameLogin: {
        nb: 'Du logger inn på chatten med samme innlogging som her.',
        nn: 'Du loggar inn på chatten med same innlogging som her.',
        en: 'You sign in to the chat with the same login as here.',
    },
    accountAtFirstLogin: {
        nb: 'Du får en konto på chatten første gang du logger inn der, med samme innlogging som her.',
        nn: 'Du får ein konto på chatten første gongen du loggar inn der, med same innlogging som her.',
        en: 'You get an account on the chat the first time you sign in there, with the same login as here.',
    },
    openChat: { nb: 'Åpne chatten', nn: 'Opne chatten', en: 'Open the chat' },

    notifications: { nb: 'Varsler', nn: 'Varsel', en: 'Notifications' },
    howChannelsFollow: {
        nb: 'Kanalen Chat gjelder alt på chatten, til du har valgt noe annet for en kanal under den. '
            + 'Vil du ikke ha varsler fra chatten, slår du av alt der og lagrer med underkanaler.',
        nn: 'Kanalen Chat gjeld alt på chatten, til du har valt noko anna for ein kanal under han. '
            + 'Vil du ikkje ha varsel frå chatten, slår du av alt der og lagrar med underkanalar.',
        en: 'The Chat channel applies to everything on the chat, until you have chosen something else for a channel '
            + 'under it. If you do not want notifications from the chat, turn everything off there and save with '
            + 'subchannels.',
    },

    chatSpaces: { nb: 'Chatområder', nn: 'Chatområde', en: 'Chat spaces' },
    inNoSpace: {
        nb: 'Du er ikke med i noe chatområde.',
        nn: 'Du er ikkje med i noko chatområde.',
        en: 'You are not in any chat space.',
    },
    howToChoose: {
        nb: 'For hvert chatområde velger du hvordan du varsles om meldinger som nevner deg, og '
            + 'om alle andre meldinger. Før du har valgt, følger de innstillingene dine for '
            + 'kanalen Chat over.',
        nn: 'For kvart chatområde vel du korleis du blir varsla om meldingar som nemner deg, og '
            + 'om alle andre meldingar. Før du har valt, følgjer dei innstillingane dine for '
            + 'kanalen Chat over.',
        en: 'For each chat space you choose how you are notified of messages that mention you, and '
            + 'of all other messages. Until you have chosen, they follow your settings for '
            + 'the Chat channel above.',
    },
    theCommittee: { nb: 'Komiteen', nn: 'Komiteen', en: 'The committee' },
    mentions: { nb: 'Omtaler', nn: 'Omtalar', en: 'Mentions' },
    otherMessages: { nb: 'Alle andre meldinger', nn: 'Alle andre meldingar', en: 'All other messages' },
    spacesYouRun: { nb: 'Chatområder du styrer', nn: 'Chatområde du styrer', en: 'Chat spaces you run' },
} satisfies Texts
