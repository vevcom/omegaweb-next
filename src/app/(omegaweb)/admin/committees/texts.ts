import type { Texts } from '@/lib/languages'

export const texts = {
    committees: { nb: 'Komitéer', nn: 'Komitear', en: 'Committees' },
    noCommittees: { nb: 'Ingen komitéer', nn: 'Ingen komitear', en: 'No committees' },
    displayOrder: { nb: 'Rekkefølge', nn: 'Rekkjefølgje', en: 'Display order' },
    whatDisplayOrderIs: {
        nb: 'Rekkefølgen komitéene vises i på komitésiden. Dra for å flytte.',
        nn: 'Rekkjefølgja komiteane blir viste i på komitésida. Dra for å flytte.',
        en: 'The order the committees are shown in on the committees page. Drag to move.',
    },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    shortName: { nb: 'Kortnavn', nn: 'Kortnamn', en: 'Short name' },
    logo: { nb: 'Logo', nn: 'Logo', en: 'Logo' },
    logoAlt: { nb: 'Alternativ tekst for logo', nn: 'Alternativ tekst for logo', en: 'Alternative text for the logo' },
    credit: { nb: 'Kreditert', nn: 'Kreditert', en: 'Credited to' },
    license: { nb: 'Lisens', nn: 'Lisens', en: 'Licence' },
} satisfies Texts
