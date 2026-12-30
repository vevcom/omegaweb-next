import { omegaLinks } from '@/app/(omegaweb)/links'
import { readUserMenu } from '@/app/(omegaweb)/users/[username]/readUserMenu'
import { serverLayout } from '@/app/ServerPage'
import MenuPanes from '@/components/MenuPanes/MenuPanes'
import ProfilePicture from '@/components/User/ProfilePicture'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { faCog, faSignOut, faUser } from '@fortawesome/free-solid-svg-icons'
import type { LayoutOperationArgs } from '@/app/ServerPage'

const logOut = { key: 'logout', name: 'Logg ut', href: appHref('/logout'), icon: faSignOut }

/**
 * The menu of a user's pages beside the page. Each item carries the authorizers of the page it points
 * at, so what is shown is what the session may open, which is not only the user themselves.
 */
export default serverLayout({
    operation: async ({ params, session }: LayoutOperationArgs<{ username: string }>) => {
        // `me` without a user is sent on by the page itself.
        const username = params.username === 'me' ? session.user?.username : params.username
        if (!username) return null

        const { user, membership, settings, hasMenu } = await readUserMenu(username, session)
        if (!hasMenu) return null

        const isOwn = session.user?.username === username
        return {
            user,
            root: omegaLinks.userPage({ username }, 'menu'),
            groups: [
                {
                    header: { icon: faUser, title: isOwn ? 'Min side' : `${user.firstname} ${user.lastname}` },
                    links: membership,
                },
                ...(settings.length > 0 ? [{ header: { icon: faCog, title: 'Innstillinger' }, links: settings }] : []),
                ...(isOwn ? [{ links: [logOut], error: true }] : []),
            ],
        }
    },
    render: ({ data, children }) => (data
        ? (
            <MenuPanes
                groups={data.groups}
                root={data.root}
                linkIcons
                bare
                header={
                    <SiteLink
                        href={omegaLinks.user(data.user)}
                        className="flex items-center gap-4 p-4 rounded-round bg-base-100 text-base-content no-underline"
                    >
                        <ProfilePicture profileImage={data.user.image} width={64} className="size-16" />
                        <span className="flex flex-col">
                            <span className="text-l font-bold">{data.user.firstname} {data.user.lastname}</span>
                            <span className="text-s text-base-content/80">{data.user.username}</span>
                        </span>
                    </SiteLink>
                }
            >
                {children}
            </MenuPanes>
        )
        : children),
})
