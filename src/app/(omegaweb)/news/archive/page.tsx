import OldNewsList from './OldNewsList'
import NewsCard from '@/app/(omegaweb)/news/NewsCard'
import { OldNewsPaging } from '@/contexts/paging/OldNewsPaging'
import { Paging } from '@/components/Paging/Paging'
import { newsServerCapabilities } from '@/capabilities/news/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: newsRoutes.archive,
    operation: async () => newsServerCapabilities.readOldPage({
        params: {
            paging: {
                page: {
                    page: 0,
                    pageSize,
                    cursor: null,
                },
                details: undefined
            },
        }
    }),
    metadata: () => ({ title: 'Nyhetsarkiv' }),
    render: ({ data: serverRendered }) => (
        <PageWrapper back={{ href: newsRoutes.list.href, label: 'Nyheter' }}>
            <Paging.Provider
                paging={OldNewsPaging}
                startPage={{
                    page: 1,
                    pageSize,
                }}
                details={undefined}
                serverRenderedData={serverRendered}
            >
                <OldNewsList serverRendered={serverRendered.map(news => <NewsCard key={news.id} news={news} />)} />
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
