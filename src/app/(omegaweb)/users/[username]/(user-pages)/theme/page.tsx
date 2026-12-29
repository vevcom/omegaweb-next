import ThemeForm from '@/app/(omegaweb)/users/[username]/(user-pages)/theme/ThemeForm'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.theme,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'theme', session)
        const privateUser = await userServerCapabilities.read({ params: { username: profile.user.username } })
        return { username: profile.user.username, theme: privateUser.theme }
    },
    render: ({ data }) => (
        <ThemeForm username={data.username} activeTheme={data.theme}></ThemeForm>
    ),
})

export default page
export { generateMetadata }
