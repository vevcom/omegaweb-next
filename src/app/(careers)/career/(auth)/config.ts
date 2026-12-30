import { companyLoginRoutes } from '@/app/(careers)/career/(company-auth)/company-login/routes'
import type { AuthPages } from '@/pageKits/auth/config'

/**
 * The sign in and sign up flow on the career site: the same account as on Omega's site, landing on
 * the frontpage, and beside it the login of a company user.
 */
export const careersAuthPages = {
    mount: { site: 'CAREERS', mount: '' },
    config: {
        siteName: 'Contactor',
        afterLoginPath: '',
        afterLogoutPath: '',
        accountNotice: 'Contactor er karrieresiden til linjeforeningen Omega ved NTNU, og brukeren du lager her er en '
            + 'bruker på Omegas nettsider. Den samme brukeren gjelder både på Contactor og på Omegaveven.',
        asksSex: false,
        asksRelationshipStatus: false,
        secondLogin: {
            href: companyLoginRoutes.page.href,
            names: { user: 'Logg inn som student', second: 'Logg inn som bedrift' },
        },
    },
} satisfies AuthPages
