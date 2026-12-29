import type { Texts } from '@/lib/languages'

/** The texts of the pages for what went wrong, on every site. */
export const texts = {
    unknownError: { nb: 'Ukjent feil', nn: 'Ukjend feil', en: 'Unknown error' },
    pageNotFound: { nb: 'Side ikke funnet', nn: 'Fann ikkje sida', en: 'Page not found' },
    pageNotFoundOn: (siteTitle: string) => ({
        nb: `Fant ikke siden | ${siteTitle}`,
        nn: `Fann ikkje sida | ${siteTitle}`,
        en: `Page not found | ${siteTitle}`,
    }),
    couldNotFindPage: {
        nb: 'Fant ikke siden du lette etter.',
        nn: 'Fann ikkje sida du leitte etter.',
        en: 'Could not find the page you were looking for.',
    },
    toFrontpage: { nb: 'Til forsiden', nn: 'Til framsida', en: 'To the front page' },
} satisfies Texts
