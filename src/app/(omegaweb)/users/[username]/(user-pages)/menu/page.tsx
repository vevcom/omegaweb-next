import { serverPage } from '@/app/ServerPage'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

// On a phone this page is the menu of a user's pages alone, which the layout shows.
const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const username = params.username === 'me' ? session.user?.username : params.username
        if (!username) return notFound()
        await userServerCapabilities.readProfile({ params: { username } })
        return null
    },
    metadata: () => ({ title: 'Meny' }),
    render: () => <p className="p-8 text-center text-[1.5em] text-base-content/80">Velg en side i menyen</p>,
})

export default page
export { generateMetadata }
