import type { Texts } from '@/lib/languages'

export const texts = {
    administrate: (committee: string) => ({
        nb: `Administrer ${committee}`,
        nn: `Administrer ${committee}`,
        en: `Manage ${committee}`,
    }),
    order: { nb: 'Orden', nn: 'Orden', en: 'Order' },
    activeMembers: { nb: 'Aktive medlemmer', nn: 'Aktive medlemmer', en: 'Active members' },
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    shortName: { nb: 'Kortnavn', nn: 'Kortnamn', en: 'Short name' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    logo: { nb: 'Logo', nn: 'Logo', en: 'Logo' },
    upload: { nb: 'Last opp', nn: 'Last opp', en: 'Upload' },
    pensioning: { nb: 'Pensjonering', nn: 'Pensjonering', en: 'Retirement' },
    members: { nb: 'Medlemmer', nn: 'Medlemmer', en: 'Members' },
    migration: { nb: 'Migrering', nn: 'Migrering', en: 'Migration' },
} satisfies Texts
