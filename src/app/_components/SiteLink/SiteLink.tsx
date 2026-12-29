import HrefLink from './HrefLink'
import { hrefOfLink } from '@/lib/routes/link'
import type { HrefLinkProps } from './HrefLink'
import type { Link, LinkHref } from '@/lib/routes/link'
import type { SiteName } from '@/lib/sites/site'

type PropTypes<OnSite extends SiteName> = Omit<HrefLinkProps, 'href'> & ({
    /** A page of the app, from the routes of its part, or the href of one that has crossed from the server. */
    to: Link<OnSite> | LinkHref,
    href?: never,
} | {
    /** An address from data or out of the app. Never one already resolved for the domain. */
    href: HrefLinkProps['href'],
    to?: never,
})

/**
 * A link to a page of the app, rendered for the domain the visitor is on: site-relative on the
 * page's own domain, by the site's main domain from another site's domain. Every link in the app
 * goes through it, so `next/link` is imported by its `HrefLink` and `FollowedLinkBar` alone; anything but
 * an app path passes through as it is.
 *
 * `<SiteLink<'REVUE'> to={…}>` refuses a page of another site. Without it a link leads to any of them.
 *
 * A link to an app-wide path, such as the sign in's `/api/sso/start`, is a plain anchor: it is a
 * route and no page, so Next's router has nothing to fetch for it or to load ahead, and following
 * it is a navigation of the browser's own.
 *
 * A link the router follows shows a bar at the top of the page until the new page is there. The browser
 * says so itself for one it follows, to an app-wide path or another domain.
 *
 * It is no client component: a link holds functions, which cannot cross from the server to one, so the href is
 * taken out of it here.
 */
export default function SiteLink<OnSite extends SiteName = SiteName>({ to, href, ...props }: PropTypes<OnSite>) {
    return <HrefLink href={to === undefined ? href : hrefOfLink(to)} {...props} />
}
