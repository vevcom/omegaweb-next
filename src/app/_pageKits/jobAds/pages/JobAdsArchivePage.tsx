import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import JobAdInactiveList from '@/components/JobAds/JobAdInactiveList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import { Paging } from '@/components/Paging/Paging'

/** The archive of inactive job ads, on both Omega's site and the career site. */
export const jobAdsArchivePage = jobAdPageKit.page({
    route: 'archive',
    operation: () => ({}),
    metadata: () => ({ title: 'Arkiverte jobbannonser' }),
    render: ({ mount, routes }) => (
        <PageWrapper back={{ href: routes.list.href, label: 'Jobbannonser' }}>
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
                <JobAdInactiveList mount={mount} />
            </Paging.Provider>
        </PageWrapper>
    ),
})
