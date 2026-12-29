import OmegaId from '@/components/OmegaId/Identification/OmegaId'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.omegaId,
    operation: async ({ params, session }) => {
        await getProfileForUserPage(params, 'omegaid', session)
    },
    metadata: () => ({ title: 'Omega-ID' }),
    render: () => (
        <div className="
            min-h-full flex justify-center items-center p-[1rem] bg-base-100 rounded-round
            [&>div]:w-full [&>div]:max-w-[20rem]
        ">
            <OmegaId />
        </div>
    ),
})

export default page
export { generateMetadata }
