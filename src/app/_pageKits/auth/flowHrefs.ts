import { omegaTermsRoutes } from '@/app/(omegaweb)/terms/routes'
import { careerTermsRoutes } from '@/app/(careers)/career/terms/routes'
import { revueTermsRoutes } from '@/app/(revue)/revue/(static-theme)/terms/routes'
import { ssoStartHref } from '@/auth/sso/links'
import { appHref } from '@/lib/sites/href'
import { Site } from '@/lib/sites/site'
import type { AppHref } from '@/lib/sites/href'
import type { SiteName } from '@/lib/sites/site'
import type { AuthPagesConfig } from './config'

/*
 * Where the flow goes that is no page of the kit. Its pages are in authRoutes.
 */

/**
 * Starts the sign in, on the domain the visitor is on, see ssoStartHref. It lands on the callback, or on the site's
 * after-login page without one. The form itself is `authRoutes(config).loginForm`.
 */
export function signInHref(config: AuthPagesConfig, { callbackUrl }: { callbackUrl?: AppHref } = {}): AppHref {
    return ssoStartHref(callbackUrl ?? afterLoginHref(config))
}

/** Where a login lands when there is no page to come back to. */
export function afterLoginHref({ site, afterLoginPath }: AuthPagesConfig): AppHref {
    return hrefOnSite(site, afterLoginPath)
}

export function afterLogoutHref({ site, afterLogoutPath }: AuthPagesConfig): AppHref {
    return hrefOnSite(site, afterLogoutPath)
}

/** The terms of each site, which are read logged out, on the site's own domain. */
export const termsHrefs: Record<SiteName, AppHref> = {
    OMEGAWEB: omegaTermsRoutes.page.href,
    CAREERS: careerTermsRoutes.page.href,
    REVUE: revueTermsRoutes.page.href,
}

/**
 * The page the login form's switch to the second login carries: the `destination` the authorize
 * endpoint hands on, or else the form's own callbackUrl. Without the endpoint, on the auth domain
 * itself, that is the page. Through it without a destination, because the page was too long or the
 * url was made by hand, it is the authorization, which the second login refuses for its frontpage.
 */
export function secondLoginCallback({ callbackUrl, destination }: {
    callbackUrl: AppHref | null,
    destination: AppHref | null,
}): AppHref | null {
    return destination ?? callbackUrl
}

function hrefOnSite(site: SiteName, path: string): AppHref {
    // The frontpage of the site at the root of the app is '', which is no href.
    return appHref(Site.of(site).pagesPath(path) || '/')
}
