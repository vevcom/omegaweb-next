import { jobAdRoutes } from '@/pageKits/jobAds/routes'
import JobAdInactiveList from '@/components/JobAds/JobAdInactiveList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import { Paging } from '@/components/Paging/Paging'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

/** The archive of inactive job ads, rendered under `${path}/archive` on both Omega's site and the career site. */
export function jobAdsArchivePage(config: JobAdPagesConfig) {
    return serverPage({
        route: jobAdRoutes(config).archive,
        operation: () => ({}),
        metadata: () => ({ title: 'Arkiverte jobbannonser' }),
        render: () => (
            <PageWrapper headerItem={
                <SiteLink to={jobAdRoutes(config).list} className="
                    text-base-content
                    [&_svg]:size-[30px]!
                ">
                    <FontAwesomeIcon icon={faArrowLeft} />
                </SiteLink>
            }>
                <Paging.Provider
                    paging={JobAdInactivePaging}
                    startPage={{
                        page: 0,
                        pageSize: 12,
                    }}
                    details={{
                        name: null,
                        type: null,
                    }}
                    serverRenderedData={[]}
                >
                    <JobAdInactiveList config={config} />
                </Paging.Provider>
            </PageWrapper>
        ),
    })
}
