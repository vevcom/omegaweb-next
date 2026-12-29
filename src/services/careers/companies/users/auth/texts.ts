import type { Texts } from '@/lib/languages'

export const texts = {
    companyUserGone: {
        nb: 'Bedriftsbrukeren finnes ikke eller er deaktivert',
        nn: 'Bedriftsbrukaren finst ikkje eller er deaktivert',
        en: 'The company user does not exist or is deactivated',
    },
    verifyEmailLinkSpent: {
        nb: 'Lenken er allerede brukt eller utdatert. Be om en ny fra siden til brukeren.',
        nn: 'Lenkja er allereie brukt eller utdatert. Be om ei ny frå sida til brukaren.',
        en: 'The link is already used or out of date. Ask for a new one from the page of the user.',
    },
    emailTaken: {
        nb: 'E-postadressen tilhører allerede en annen bedriftsbruker.',
        nn: 'E-postadressa høyrer allereie til ein annan bedriftsbrukar.',
        en: 'The email address already belongs to another company user.',
    },
} satisfies Texts
