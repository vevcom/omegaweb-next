import Card from '@/components/UI/Card'
import UserDots from '@/components/Dot/UserDots'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { dotServerCapabilities } from '@/capabilities/dots/serverCapabilities'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.dots,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'dots', session)
        const dots = await dotServerCapabilities.readForUser({ params: { userId: profile.user.id } })
        return { profile, dots }
    },
    render: ({ data }) => (
        <Card className="min-h-full">
            <h2>Prikker</h2>
            {/* Giving and changing dots administrates the user, so it waits for edit mode on their profile. */}
            <UserDots userId={data.profile.user.id} dots={data.dots} editMode />
        </Card>
    ),
})

export default page
export { generateMetadata }
