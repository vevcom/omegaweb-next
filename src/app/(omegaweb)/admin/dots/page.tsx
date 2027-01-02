import SelectUserForDots from './SelectUserForDots'
import ButtonLink from '@/components/UI/ButtonLink'
import UserDots from '@/components/Dot/UserDots'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupsProvider from '@/contexts/Groups'
import { dotServerCapabilities } from '@/capabilities/dots/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { userLib } from '@/services/users/lib'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.dots,
    operation: async ({ searchParams, session }) => {
        await authorizeAdminPage('dots', session)
        const { userId } = searchParams
        const onlyActive = searchParams.onlyActive ?? false

        if (userId === null) {
            const groups = await groupServerCapabilities.readExpandedOfAllTypes({})
            return { userId: null, onlyActive, groups } as const
        }

        const [user, dots] = await Promise.all([
            userServerCapabilities.readBasic({ params: { id: userId } }),
            dotServerCapabilities.readForUser({ params: { userId, onlyActive } }),
        ])

        return { userId, onlyActive, user, dots } as const
    },
    metadata: (data) => ({
        title: data.userId === null ? 'Prikker' : `Prikker for ${userLib.fullName(data.user)}`,
    }),
    render: ({ data }) => {
        if (data.userId === null) {
            return (
                <PageWrapper>
                    <div className="p-4 flex flex-col gap-4">
                        <i>Velg brukeren du vil se prikkene til</i>
                        <GroupsProvider groups={data.groups}>
                            <SelectUserForDots />
                        </GroupsProvider>
                    </div>
                </PageWrapper>
            )
        }

        return (
            <PageWrapper>
                <div className="p-4 flex flex-col gap-4">
                    <div className="flex flex-row flex-wrap items-center gap-2">
                        <ButtonLink className="font-light m-0!" to={adminRoutes.dots}>
                            Velg en annen bruker
                        </ButtonLink>
                        <ButtonLink className="font-light m-0!"
                            to={adminRoutes.dots.query({ userId: data.userId, onlyActive: !data.onlyActive })}
                        >
                            {data.onlyActive ? 'Vis alle prikker' : 'Vis kun aktive prikker'}
                        </ButtonLink>
                    </div>
                    <UserDots userId={data.user.id} dots={data.dots} />
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
