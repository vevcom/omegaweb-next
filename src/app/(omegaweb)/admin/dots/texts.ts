import type { Texts } from '@/lib/languages'

export const texts = {
    dots: { nb: 'Prikker', nn: 'Prikkar', en: 'Dots' },
    dotsOf: (name: string) => ({
        nb: `Prikker for ${name}`,
        nn: `Prikkar for ${name}`,
        en: `Dots for ${name}`,
    }),
    chooseUser: {
        nb: 'Velg brukeren du vil se prikkene til',
        nn: 'Vel brukaren du vil sjå prikkane til',
        en: 'Choose the user whose dots you want to see',
    },
    chooseAnotherUser: { nb: 'Velg en annen bruker', nn: 'Vel ein annan brukar', en: 'Choose another user' },
    showAll: { nb: 'Vis alle prikker', nn: 'Vis alle prikkar', en: 'Show all dots' },
    showOnlyActive: { nb: 'Vis kun aktive prikker', nn: 'Vis berre aktive prikkar', en: 'Show only active dots' },
} satisfies Texts
