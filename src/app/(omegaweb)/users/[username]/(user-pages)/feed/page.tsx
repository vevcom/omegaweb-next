import FeedList from './FeedList'
import Card from '@/components/UI/Card'
import HeaderRow from '@/components/HeaderItems/HeaderRow'
import { Paging } from '@/components/Paging/Paging'
import { FeedPaging } from '@/contexts/paging/FeedPaging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { feedServerCapabilities } from '@/capabilities/notifications/feed/serverCapabilities'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.feed,
    operation: async ({ params, searchParams, session }) => {
        const { profile } = await getProfileForUserPage(params, 'feed', session)
        const archived = searchParams.archived ?? false
        const items = await feedServerCapabilities.readPage({
            params: {
                paging: {
                    page: { pageSize, page: 0, cursor: null },
                    details: { userId: profile.user.id, archived },
                },
            },
        })
        return { user: profile.user, archived, items }
    },
    render: ({ data: { user, archived, items } }) => (
        <Card className="min-h-full">
            <div className="mb-4">
                {archived
                    ? <HeaderRow
                        back={{ href: omegaLinks.userPage(user, 'feed'), label: 'Feed' }}
                        headerItem={<h2>Arkivert</h2>}
                    />
                    : <HeaderRow headerItem={<h2>Feed</h2>} archiveHref={archiveHref(user)} />}
            </div>
            {items.length === 0 && archived && <p>Du har ikke arkivert noe.</p>}
            {items.length === 0 && !archived && (
                <p>
                    Feeden din er tom.{' '}
                    <SiteLink href={omegaLinks.userNotifications(user)}>Velg hvilke varslinger som skal hit</SiteLink>
                </p>
            )}
            {items.length > 0 && (
                <Paging.Provider
                    key={archived ? 'archived' : 'feed'}
                    paging={PagingContext.bind(FeedPaging, { authorizerData: { userId: user.id } })}
                    startPage={{ pageSize, page: 0 }}
                    details={{ userId: user.id, archived }}
                    serverRenderedData={items}
                >
                    <FeedList userId={user.id} archived={archived} />
                </Paging.Provider>
            )}
        </Card>
    ),
})

export default page
export { generateMetadata }

function archiveHref(user: { username: string }) {
    return appHref(`${omegaLinks.userPage(user, 'feed')}?${QueryParams.archived.encodeUrl(true)}`)
}
