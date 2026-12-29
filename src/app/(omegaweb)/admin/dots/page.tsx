import SelectUserForDots from './SelectUserForDots'
import { texts } from './texts'
import ButtonLink from '@/components/UI/ButtonLink'
import UserDots from '@/components/Dot/UserDots'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import GroupsProvider from '@/contexts/Groups'
import { dotServerCapabilities } from '@/capabilities/dots/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams, session }: PageOperationArgs) => {
        await authorizeAdminPage('dots', session)
        const userId = QueryParams.userId.decode(searchParams)
        const onlyActive = QueryParams.onlyActive.decode(searchParams) ?? false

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
        title: data.userId === null ? texts.dots : texts.dotsOf(`${data.user.firstname} ${data.user.lastname}`),
    }),
    render: ({ data, pickText }) => {
        if (data.userId === null) {
            return (
                <PageWrapper>
                    <div className="p-4 flex flex-col gap-4">
                        <i>{pickText(texts.chooseUser)}</i>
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
                        <ButtonLink className="font-light m-0!" href={appHref('/admin/dots')}>
                            {texts.chooseAnotherUser}
                        </ButtonLink>
                        <ButtonLink className="font-light m-0!"
                            href={appHref(
                                `/admin/dots?${QueryParams.userId.encodeUrl(data.userId)}` +
                                `&${QueryParams.onlyActive.encodeUrl(!data.onlyActive)}`
                            )}
                        >
                            {data.onlyActive ? texts.showAll : texts.showOnlyActive}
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
