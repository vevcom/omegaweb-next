import { isAppWidePath } from '@/lib/sites/context'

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
