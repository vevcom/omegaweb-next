import type { SiteDomain } from '@/lib/sites/domainConfig'

/** What the apps add to the user agent of their web view. */
export const APP_USER_AGENT = 'OmegawebApp'

/**
 * Whether a request to a site's domain says it is from the site's app. Anything can say so, so it only picks
 * between ways open to all.
 */
export function isFromAppOf(domain: SiteDomain | null, headers: Headers): boolean {
    if (!domain?.app) return false
    return headers.get('user-agent')?.split(' ').includes(APP_USER_AGENT) ?? false
}
