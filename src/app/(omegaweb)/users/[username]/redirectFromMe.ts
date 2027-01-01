import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { domainContextOfRequest, siteRedirect } from '@/app/domainContextOfRequest'
import { appHref } from '@/lib/sites/href'
import { Smorekopp } from '@/services/error'
import type { ServerPageSession } from '@/app/ServerPage'

/**
 * Sends a request for a page of `me` on to the same page of the user who asks, with the rest of the address and the
 * query. A visitor is asked to sign in, and comes back to the page. A company user is signed in and has no such pages,
 * so the login would send them straight back here.
 */
export async function redirectFromMe(session: ServerPageSession): Promise<never> {
    if (session.companyUser) return siteRedirect(omegaRoutes.frontpage)
    if (!session.user) throw new Smorekopp('UNAUTHENTICATED')

    const { path } = await domainContextOfRequest()
    const { href } = userRoutes.user(session.user)
    return siteRedirect(appHref(path.replace(/^\/users\/[^/?]+/, () => href)))
}
