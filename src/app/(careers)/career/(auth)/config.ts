import { careerLinks } from '@/app/(careers)/links'
import type { AuthPagesConfig } from '@/pageKits/auth/config'

/**
 * The sign in and sign up flow on the career site: the same account as on Omega's site, landing on
 * the frontpage, and beside it the login of a company user.
 */
export const careersAuthPages = {
    site: 'CAREERS',
    mountPath: '',
    siteName: 'Contactor',
    afterLoginPath: '',
    afterLogoutPath: '',
    accountNotice: {
        nb: 'Contactor er karrieresiden til linjeforeningen Omega ved NTNU, og brukeren du lager her er en '
            + 'bruker på Omegas nettsider. Den samme brukeren gjelder både på Contactor og på Omegaveven.',
        nn: 'Contactor er karrieresida til linjeforeininga Omega ved NTNU, og brukaren du lagar her, er ein '
            + 'brukar på nettsidene til Omega. Den same brukaren gjeld både på Contactor og på Omegaveven.',
        en: 'Contactor is the career site of the student association Omega at NTNU, and the user you create here is '
            + 'a user on the websites of Omega. The same user works both on Contactor and on Omegaveven.',
    },
    asksSex: false,
    secondLogin: {
        href: careerLinks.companyLogin(),
        names: {
            user: { nb: 'Logg inn som student', nn: 'Logg inn som student', en: 'Sign in as a student' },
            second: { nb: 'Logg inn som bedrift', nn: 'Logg inn som bedrift', en: 'Sign in as a company' },
        },
    },
} satisfies AuthPagesConfig
