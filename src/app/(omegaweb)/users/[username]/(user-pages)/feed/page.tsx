import FeedList from './FeedList'
import Card from '@/components/UI/Card'
import { Paging } from '@/components/Paging/Paging'
import { FeedPaging } from '@/contexts/paging/FeedPaging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { feedServerCapabilities } from '@/capabilities/notifications/feed/serverCapabilities'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { PageOperationArgs } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'feed', session)
        const items = await feedServerCapabilities.readPage({
            params: {
                paging: {
                    page: { pageSize, page: 0, cursor: null },
                    details: { userId: profile.user.id },
                },
            },
        })
        return { user: profile.user, items }
    },
    render: ({ data: { user, items } }) => (
        <Card className="min-h-full">
            <h2>Feed</h2>
            {items.length === 0 ? (
                <p>
                    Feeden din er tom.{' '}
                    <SiteLink href={omegaLinks.userNotifications(user)}>Velg hvilke varslinger som skal hit</SiteLink>
                </p>
            ) : (
                <Paging.Provider
                    paging={PagingContext.bind(FeedPaging, { authorizerData: { userId: user.id } })}
                    startPage={{ pageSize, page: 0 }}
                    details={{ userId: user.id }}
                    serverRenderedData={items}
                >
                    <FeedList userId={user.id} />
                </Paging.Provider>
            )}
        </Card>
    ),
})

export default page
export { generateMetadata }
