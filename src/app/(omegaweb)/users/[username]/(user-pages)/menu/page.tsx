import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { readUserMenu } from '@/app/(omegaweb)/users/[username]/readUserMenu'
import { usernameOf } from '@/app/(omegaweb)/users/[username]/usernameOf'
import { notFound } from 'next/navigation'

// On a phone this page is the menu of a user's pages alone, which the layout shows.
const { page, generateMetadata } = serverPage({
    route: userRoutes.user.menu,
    operation: async ({ params, session }) => {
        const username = usernameOf(params.username, session)
        if (!username) return notFound()
        const { hasMenu } = await readUserMenu(username, session)
        if (!hasMenu) await siteRedirect(userRoutes.user({ username }))
        return null
    },
    metadata: () => ({ title: 'Meny' }),
    render: () => <p className="p-8 text-center text-[1.5em] text-base-content/80">Velg en side i menyen</p>,
})

export default page
export { generateMetadata }
