import type { Texts } from '@/lib/languages'

export const texts = {
    bio: { nb: 'Bio:', nn: 'Bio:', en: 'Bio:' },
    studies: { nb: 'Studier:', nn: 'Studium:', en: 'Studies:' },
    class: { nb: 'Klasse:', nn: 'Klasse:', en: 'Year:' },
    noClass: { nb: 'Ingen klasse', nn: 'Ingen klasse', en: 'No year' },
    noMembershipTitle: { nb: 'Kunne ikke finne tittel', nn: 'Kunne ikkje finne tittel', en: 'Could not find a title' },
} satisfies Texts
