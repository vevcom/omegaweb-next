import type { Texts } from '@/lib/languages'

export const texts = {
    profile: { nb: 'Profil', nn: 'Profil', en: 'Profile' },
    myPage: { nb: 'Min side', nn: 'Mi side', en: 'My page' },
    // Bokmål gives a name that ends in an s-sound the apostrophe alone.
    pagesOf: (name: string) => ({
        nb: /[sxz]$/i.test(name) ? `${name}' sider` : `${name}s sider`,
        nn: `Sidene til ${name}`,
        en: `${name}'s pages`,
    }),
    settings: { nb: 'Innstillinger', nn: 'Innstillingar', en: 'Settings' },
    logOut: { nb: 'Logg ut', nn: 'Logg ut', en: 'Sign out' },

    titleInGroup: ({ title, group }: { title: string, group: string }) => ({
        nb: `${title} i ${group}`,
        nn: `${title} i ${group}`,
        en: `${title} in ${group}`,
    }),
    committeeMemberships: { nb: 'Komitémedlemskap:', nn: 'Komitémedlemskap:', en: 'Committee memberships:' },
    activeInterestGroupMemberships: {
        nb: 'Aktive interessegruppemedlemskap:',
        nn: 'Aktive interessegruppemedlemskap:',
        en: 'Active interest group memberships:',
    },
    relationshipStatus: { nb: 'Sivilstatus:', nn: 'Sivilstatus:', en: 'Relationship status:' },
    email: { nb: 'E-post:', nn: 'E-post:', en: 'Email:' },
    username: { nb: 'Brukernavn:', nn: 'Brukarnamn:', en: 'Username:' },

    sendMessage: { nb: 'Send melding', nn: 'Send melding', en: 'Send message' },
    notOnTheChat: (firstname: string) => ({
        nb: `${firstname} er ikke på chatten`,
        nn: `${firstname} er ikkje på chatten`,
        en: `${firstname} is not on the chat`,
    }),
} satisfies Texts
