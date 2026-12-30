import OldNewsList from './OldNewsList'
import NewsCard from '@/app/(omegaweb)/news/NewsCard'
import { OldNewsPaging } from '@/contexts/paging/OldNewsPaging'
import { Paging } from '@/components/Paging/Paging'
import { newsServerCapabilities } from '@/capabilities/news/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SiteLink from '@/components/SiteLink/SiteLink'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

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
        <PageWrapper headerItem={
            <SiteLink to={newsRoutes.list} aria-label="Til nyhetene" className="
                text-base-content
                [&_svg]:size-[30px]!
            ">
                <FontAwesomeIcon icon={faArrowLeft} />
            </SiteLink>
        }>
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
