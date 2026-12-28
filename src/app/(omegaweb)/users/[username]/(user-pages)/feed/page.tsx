import FeedList from './FeedList'
import Card from '@/components/UI/Card'
import { Paging } from '@/components/Paging/Paging'
import { FeedPaging } from '@/contexts/paging/FeedPaging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { feedServerCapabilities } from '@/capabilities/notifications/feed/serverCapabilities'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { PageOperationArgs } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    operation: async ({ params, searchParams, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'feed', session)
        const archived = QueryParams.archived.decode(searchParams) ?? false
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
            <h2>{archived ? 'Arkivert' : 'Feed'}</h2>
            {archived
                ? <SiteLink href={omegaLinks.userPage(user, 'feed')}>Til feeden</SiteLink>
                : <SiteLink href={archiveHref(user)}>Se arkiverte</SiteLink>}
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
