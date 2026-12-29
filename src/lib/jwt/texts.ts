import type { Texts } from '@/lib/languages'

/** What is wrong with a token, said of the link in a mail, since that is where a user meets one. */
export const texts = {
    expired: { nb: 'Lenken er utløpt', nn: 'Lenkja har gått ut', en: 'The link has expired' },
    invalid: { nb: 'Lenken er ugyldig', nn: 'Lenkja er ugyldig', en: 'The link is invalid' },
} satisfies Texts
