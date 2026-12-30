import '@ow-server-only'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { runCapability } from '@/auth/authorizer/capabilities'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import type { ServerPageSession } from '@/app/ServerPage'

/**
 * The user and what of the menu of their pages the session may open. The layout that shows the menu
 * and the page that is the menu on a phone both read it, so that they agree on whether there is one.
 */
export async function readUserMenu(username: string, session: ServerPageSession) {
    const { user } = await userServerCapabilities.readProfile({ params: { username } })
    const ledgerAccount = runCapability(session, { capability: ledgerAccountCapabilities.readPage }).authorized
        ? await ledgerAccountServerCapabilities.read({ params: { userId: user.id } })
        : null
    const nav = userNavDef({ username, userId: user.id, ledgerAccountId: ledgerAccount?.id })
    const [membership, settings] = await Promise.all([nav.membership.visible(session), nav.settings.visible(session)])

    // One thing to view needs no menu.
    return { user, membership, settings, hasMenu: membership.length + settings.length > 1 }
}
