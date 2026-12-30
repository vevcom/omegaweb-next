import LogOut from '@/pageKits/auth/components/LogOut'
import { afterLogoutHref } from '@/pageKits/auth/flowHrefs'
import { redirectToServingDomain } from '@/app/domainContextOfRequest'
import type { AuthPages } from '@/pageKits/auth/config'

/**
 * Served on the site, since logging out clears the cookie of the domain the visitor is on. It reads no session, so that a
 * visitor whose session cannot be read is logged out too. It is therefore not built with serverPage, and sends a request
 * that reached the wrong domain on itself.
 */
export function logoutPage(pages: AuthPages) {
    return async function LogoutPage() {
        await redirectToServingDomain()
        return <LogOut callbackUrl={afterLogoutHref(pages)} />
    }
}
