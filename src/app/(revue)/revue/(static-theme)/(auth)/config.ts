import type { AuthPagesConfig } from '@/pageKits/auth/config'

/** The sign in and sign up flow on the revue site: the same account as on Omega's site, landing on the frontpage. */
export const revueAuthPages: AuthPagesConfig = {
    site: 'REVUE',
    mountPath: '',
    siteName: 'Omegarevyen',
    afterLoginPath: '',
    afterLogoutPath: '',
    accountNotice: {
        nb: 'Omegarevyen er revyen til linjeforeningen Omega ved NTNU, og brukeren du lager her er en bruker '
            + 'på Omegas nettsider. Den samme brukeren gjelder både på Omegarevyen og på Omegaveven.',
        nn: 'Omegarevyen er revyen til linjeforeininga Omega ved NTNU, og brukaren du lagar her, er ein brukar '
            + 'på nettsidene til Omega. Den same brukaren gjeld både på Omegarevyen og på Omegaveven.',
        en: 'Omegarevyen is the revue of the student association Omega at NTNU, and the user you create here is a user '
            + 'on the websites of Omega. The same user works both on Omegarevyen and on Omegaveven.',
    },
    asksSex: true,
    secondLogin: null,
}
