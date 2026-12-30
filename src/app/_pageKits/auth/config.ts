import type { PageKitConfig } from '@/lib/routes/pageKit'
import type { AppHref } from '@/lib/sites/href'

/** The sign in and sign up flow where it is mounted, which is at the top of every site. */
export type AuthPages = PageKitConfig<AuthPagesConfig> & { mount: { mount: '' } }

/** What differs between the sites in the sign in and sign up flow. */
export type AuthPagesConfig = {
    /** What the sign up welcomes the user to. */
    siteName: string,
    /** Where a login lands when there is no page to come back to, relative to the site's root. '' is the frontpage. */
    afterLoginPath: string,
    afterLogoutPath: string,
    /** Explains during sign up where else the account is used. null on the account's own site. */
    accountNotice: string | null,
    /** Whether sign up asks the user's sex, which Omega's own site does and a site for companies has no use for. */
    asksSex: boolean,
    /** Whether sign up asks the user's relationship status, which a site for companies has no use for either. */
    asksRelationshipStatus: boolean,
    /** A login of the site for an account that is no user's, offered at the top of the login form. null for none. */
    secondLogin: SecondLogin | null,
}

/**
 * The site's own login for another kind of account. The login form links to it with the page the
 * visitor was going to as `QueryParams.callbackUrl`, and it offers the user's login back.
 */
export type SecondLogin = {
    href: AppHref,
    /** What the switch between the two logins calls each of them, on both sides. */
    names: { user: string, second: string },
}
