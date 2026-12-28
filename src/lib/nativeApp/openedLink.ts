import { DomainContext, isAppWidePath } from '@/lib/sites/context'
import { isAppPath } from '@/lib/sites/href'

/**
 * The page of the site a link that opened the app is to, or null for any other address. The phone keeps the
 * routes that are no page out of the app, but another app can hand it any address.
 */
export function pageOfOpenedLink(link: string, origin: string): string | null {
    try {
        const { href, pathname } = new URL(link)
        const path = decodeURIComponent(pathname)
        // Two slashes first are taken away on the server, by a redirect to whatever follows them.
        return href.startsWith(`${origin}/`) && !path.startsWith('//') && !isAppWidePath(path) ? href : null
    } catch {
        return null
    }
}

/**
 * The page a push notification is about, given by its path in the app, or null when that is no page of ours. Another
 * app can hand ours a tap with any path in it.
 */
export function pageOfPush(path: string, context: DomainContext, origin: string): string | null {
    if (!isAppPath(path)) return null
    const page = new URL(context.resolveHref(path), origin)
    if (page.origin !== origin && !DomainContext.domainOfHost(page.host)) return null
    return pageOfOpenedLink(page.href, page.origin)
}
