import type { Texts } from '@/lib/languages'

export const texts = {
    spaceNotFound: { nb: 'Fant ikke chatområdet', nn: 'Fann ikkje chatområdet', en: 'Could not find the chat space' },
    roomNotFound: { nb: 'Fant ikke rommet', nn: 'Fann ikkje rommet', en: 'Could not find the room' },
    signedInOnly: {
        nb: 'Bare de som har logget inn på chatten kan legges til',
        nn: 'Berre dei som har logga inn på chatten, kan leggjast til',
        en: 'Only those who have signed in to the chat can be added',
    },
    roomIsOpen: {
        nb: 'Alle i chatområdet kan gå inn i dette rommet',
        nn: 'Alle i chatområdet kan gå inn i dette rommet',
        en: 'Everyone in the chat space can enter this room',
    },
    spaceMembersOnly: {
        nb: 'Bare medlemmer av chatområdet kan legges til i et privat rom',
        nn: 'Berre medlemmer av chatområdet kan leggjast til i eit privat rom',
        en: 'Only members of the chat space can be added to a private room',
    },
    noFreeUsername: (username: string) => ({
        nb: `Fant ikke noe ledig brukernavn på chatten til ${username}`,
        nn: `Fann ikkje noko ledig brukarnamn på chatten til ${username}`,
        en: `Could not find a free username on the chat for ${username}`,
    }),
    noChatAccount: {
        nb: 'Brukeren har ingen chatkonto',
        nn: 'Brukaren har ingen chatkonto',
        en: 'The user has no chat account',
    },

    ownAccountToMake: {
        nb: 'Bare du selv kan opprette chatkontoen din',
        nn: 'Berre du sjølv kan opprette chatkontoen din',
        en: 'Only you can create your chat account',
    },
    ownAccountToSee: {
        nb: 'Bare du selv ser chatkontoen din',
        nn: 'Berre du sjølv ser chatkontoen din',
        en: 'Only you can see your chat account',
    },
    ownSpacesToSee: {
        nb: 'Bare du selv ser chatområdene dine',
        nn: 'Berre du sjølv ser chatområda dine',
        en: 'Only you can see your chat spaces',
    },
    spacesYouRunToSee: {
        nb: 'Bare du selv ser chatområdene du styrer',
        nn: 'Berre du sjølv ser chatområda du styrer',
        en: 'Only you can see the chat spaces you run',
    },
    mustRunSpace: {
        nb: 'Du må styre chatområdet for å få tilgang',
        nn: 'Du må styre chatområdet for å få tilgang',
        en: 'You must be one of those who run the chat space to get access',
    },
} satisfies Texts
