import type { Texts } from '@/lib/languages'

export const texts = {
    topFlairIsShownFirst: {
        nb: 'Den øverste tildelte flairen vises først på brukerens profil og bestemmer fargen på brukerprofilen.',
        nn: 'Den øvste tildelte flairen blir vist først på profilen til brukaren og bestemmer fargen på brukarprofilen.',
        en: "The top assigned flair is shown first on the user's profile and decides its colour.",
    },
    flair: { nb: 'Flair', nn: 'Flair', en: 'Flair' },
    action: { nb: 'Handling', nn: 'Handling', en: 'Action' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
    assign: { nb: 'Tildel', nn: 'Tildel', en: 'Assign' },
} satisfies Texts
