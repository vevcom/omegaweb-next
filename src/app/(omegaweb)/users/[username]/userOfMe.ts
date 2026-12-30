import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { Smorekopp } from '@/services/error'
import type { ServerPageSession } from '@/app/ServerPage'

/**
 * The user `me` stands for where a username stands in an address. A visitor is asked to sign in, and comes back to the
 * page. A company user is signed in and has no such pages, so the login would send them straight back here.
 */
export async function userOfMe(session: ServerPageSession) {
    if (session.user) return session.user
    if (session.companyUser) return siteRedirect(omegaRoutes.frontpage)
    throw new Smorekopp('UNAUTHENTICATED')
}
