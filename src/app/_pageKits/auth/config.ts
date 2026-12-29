import type { PagesMount } from '@/lib/sites/defineLinks'
import type { LanguageText } from '@/lib/languages'
import type { AppHref } from '@/lib/sites/href'

/**
 * How a site renders the sign in and sign up flow. Its pages sit at the site's root, at the sub
 * paths authPagePaths names.
 */
export type AuthPagesConfig = PagesMount<''> & {
    /** What the sign up welcomes the user to. */
    siteName: string,
    /** Where a login lands when there is no page to come back to, relative to the site's root. '' is the frontpage. */
    afterLoginPath: string,
    afterLogoutPath: string,
    /** Explains during sign up where else the account is used. null on the account's own site. */
    accountNotice: LanguageText | null,
    /** Whether sign up asks the user's sex, which Omega's own site does and a site for companies has no use for. */
    asksSex: boolean,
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
    names: { user: LanguageText, second: LanguageText },
}
