import type { Texts } from '@/lib/languages'

export const texts = {
    chat: { nb: 'Chat', nn: 'Chat', en: 'Chat' },
    chatFor: (committee: string) => ({
        nb: `Chat for ${committee}`,
        nn: `Chat for ${committee}`,
        en: `Chat for ${committee}`,
    }),
    hasNoSpace: (committee: string) => ({
        nb: `${committee} har ikke noe chatområde. Et chatområde er komiteens egne rom på chatten, der `
            + 'de aktive medlemmene er med av seg selv.',
        nn: `${committee} har ikkje noko chatområde. Eit chatområde er komiteen sine eigne rom på chatten, der `
            + 'dei aktive medlemmene er med av seg sjølve.',
        en: `${committee} has no chat space. A chat space is the committee's own rooms on the chat, where `
            + 'the active members are included automatically.',
    }),
    createSpace: { nb: 'Opprett chatområde', nn: 'Opprett chatområde', en: 'Create a chat space' },

    activeMembers: { nb: 'Aktive medlemmer', nn: 'Aktive medlemmer', en: 'Active members' },
    activeAreInByThemselves: {
        nb: 'Aktive medlemmer av komiteen er med i chatområdet av seg selv, fra de har logget inn på chatten '
            + 'første gang. De kan ikke fjernes her.',
        nn: 'Aktive medlemmer av komiteen er med i chatområdet av seg sjølve, frå dei har logga inn på chatten '
            + 'første gong. Dei kan ikkje fjernast her.',
        en: 'Active members of the committee are in the chat space automatically, from the first time they sign in '
            + 'to the chat. They cannot be removed here.',
    },
    inSpace: { nb: 'I chatområdet', nn: 'I chatområdet', en: 'In the chat space' },
    addedSoon: { nb: 'Legges til om litt', nn: 'Blir lagd til om litt', en: 'Will be added soon' },
    notSignedInYet: {
        nb: 'Har ikke logget inn på chatten ennå',
        nn: 'Har ikkje logga inn på chatten enno',
        en: 'Has not signed in to the chat yet',
    },

    earlierMembers: { nb: 'Tidligere medlemmer', nn: 'Tidlegare medlemmer', en: 'Former members' },
    earlierMembersStay: {
        nb: 'Den som slutter i komiteen blir værende i chatområdet til noen fjerner dem.',
        nn: 'Dei som sluttar i komiteen, blir verande i chatområdet til nokon fjernar dei.',
        en: 'Those who leave the committee stay in the chat space until someone removes them.',
    },
    ofOrder: (order: number | null) => ({ nb: `Orden ${order}`, nn: `Orden ${order}`, en: `Order ${order}` }),
    notSignedIn: {
        nb: 'Har ikke logget inn på chatten',
        nn: 'Har ikkje logga inn på chatten',
        en: 'Has not signed in to the chat',
    },

    outsideCommittee: { nb: 'Utenfor komiteen', nn: 'Utanfor komiteen', en: 'Outside the committee' },
    inviteFromOutside: {
        nb: 'Inviter fra utsiden av komiteen',
        nn: 'Inviter frå utsida av komiteen',
        en: 'Invite from outside the committee',
    },
} satisfies Texts
