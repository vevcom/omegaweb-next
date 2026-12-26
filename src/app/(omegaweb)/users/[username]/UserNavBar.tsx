import { SubPageNavBar, SubPageNavBarItem } from '@/components/NavBar/SubPageNavBar/SubPageNavBar'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import type { UserNavSubject } from '@/app/(omegaweb)/users/[username]/userNavDef'

/**
 * The nav for a user's pages. Each item carries the authorizers of the page it points at, so what
 * is shown is what the session may actually open - which is not only the user themselves, since
 * administrators reach several of these pages for other people.
 */
export default async function UserNavBar({ username, userId }: UserNavSubject) {
    const session = await RenderCacheServerSession.fromNextAuth()
    const items = await userNavDef({ username, userId }).membership.visible(session)

    // only view one thing -> nav not needed
    if (items.length < 2) return null

    return (
        <SubPageNavBar>
            {items.map(item => (
                <SubPageNavBarItem
                    key={item.key}
                    icon={item.icon}
                    href={item.href}
                >
                    {item.name}
                </SubPageNavBarItem>
            ))}
        </SubPageNavBar>
    )
}
