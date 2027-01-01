import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { userOfMe } from '@/app/(omegaweb)/users/[username]/userOfMe'
import { siteRedirect } from '@/app/domainContextOfRequest'
import type { ServerPageSession } from '@/app/ServerPage'
import type { UserNavPath } from '@/app/(omegaweb)/users/[username]/userNavDef'

type Params = {
    username: string
}

/**
 * Wrapper used on all of a user's pages to auth the route and get the profile it is about.
 * It is meant to be called from the page's serverPage operation, which passes the session along.
 *
 * The page is guarded with the authorizers its nav item declares, and on the same terms: passing
 * any one of them is enough to open it, because each stands for something the page lets you do.
 * Taking them from one place is what keeps the nav from offering a page that then turns you away -
 * and what stops a page being left open when its nav item is tightened.
 *
 * Being let in says nothing about which parts of the page to render. That is the page's own job:
 * it re-runs the authorizers it cares about against the returned session.
 *
 * @param params - The username of the user whose page it is, as the page's route gives it. If 'me'
 * is passed, the current user's own page is redirected to, and a visitor is asked to sign in.
 * @param path - The page's path, as `userNavDef` spells it.
 * @param session - The session of the request, as the serverPage operation receives it.
 * @returns The profile being seen.
*/
export async function getProfileForUserPage(params: Params, path: UserNavPath, session: ServerPageSession) {
    const { username } = params
    if (username === 'me') {
        const user = await userOfMe(session)
        await siteRedirect(userNavDef({ username: user.username, userId: user.id }).all.href(path))
    }

    const profile = await userServerCapabilities.readProfile({ params: { username } })

    await userNavDef({ username, userId: profile.user.id }).all.authorize(path, session)

    return { profile }
}
