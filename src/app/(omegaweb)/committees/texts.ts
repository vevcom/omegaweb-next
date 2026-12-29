import type { Texts } from '@/lib/languages'

export const texts = {
    committees: { nb: 'Komitéer', nn: 'Komitear', en: 'Committees' },
    searchForCommittee: { nb: 'Søk etter komité', nn: 'Søk etter komité', en: 'Search for a committee' },
    pensionedCommittees: { nb: 'Pensjonerte', nn: 'Pensjonerte', en: 'Retired' },
    noCommitteesMatch: {
        nb: 'Ingen komitéer matcher søket',
        nn: 'Ingen komitear passar med søket',
        en: 'No committees match the search',
    },
    noCommittees: { nb: 'Ingen komitéer å vise', nn: 'Ingen komitear å vise', en: 'No committees to show' },

    committeeIsPensioned: {
        nb: 'Denne komitéen er pensjonert. Den har ingen aktive medlemmer, og innholdet står som det var.',
        nn: 'Denne komiteen er pensjonert. Han har ingen aktive medlemmer, og innhaldet står som det var.',
        en: 'This committee is retired. It has no active members, and its content is left as it was.',
    },
    allMemberships: { nb: 'Historiske medlemskap', nn: 'Historiske medlemskap', en: 'Membership history' },
    ofOrder: (order: string) => ({ nb: `${order}. Orden`, nn: `${order}. Orden`, en: `Order ${order}` }),
    noApplicationPeriods: {
        nb: 'Fant ingen søknadsperioder',
        nn: 'Fann ingen søknadsperiodar',
        en: 'No application periods found',
    },
} satisfies Texts
