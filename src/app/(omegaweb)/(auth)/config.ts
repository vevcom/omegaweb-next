import type { AuthPages } from '@/pageKits/auth/config'

/** The sign in and sign up flow of Omega's site: the account's own, landing on the profile. */
export const omegaAuthPages: AuthPages = {
    mount: { site: 'OMEGAWEB', mount: '' },
    config: {
        siteName: 'Veven',
        afterLoginPath: '/users/me',
        afterLogoutPath: '',
        accountNotice: null,
        asksSex: true,
        asksRelationshipStatus: true,
        secondLogin: null,
    },
}
