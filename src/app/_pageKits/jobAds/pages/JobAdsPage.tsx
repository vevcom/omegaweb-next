import { jobAdLinks } from '@/pageKits/jobAds/links'
import CreateJobAdForm from '@/components/JobAds/CreateJobAdForm'
import { CreateJobAdSubmitter } from '@/components/JobAds/JobAdSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import CurrentJobAds from '@/components/JobAds/CurrentJobAds'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { CompanyPagingProvider } from '@/contexts/paging/CompanyPaging'
import CompanySelectionProvider from '@/contexts/CompanySelection'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { serverPage } from '@/app/ServerPage'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

/** The job ads list, rendered under the config's path on both Omega's site and the career site. */
export function jobAdsPage(config: JobAdPagesConfig) {
    const links = jobAdLinks(config)
    return serverPage({
        operation: () => jobAdOperations.readActive({}),
        metadata: () => ({ title: 'Jobbannonser' }),
        render: ({ data: jobAds }) => (
            <PageWrapper
                headerItem={
                    <div className="flex items-center gap-[1em]">
                        <Form.Allowed submitter={CreateJobAdSubmitter}>
                            <AddHeaderItemPopUp popUpKey={'jobAdForm'}>
                                <CompanyPagingProvider
                                    serverRenderedData={[]}
                                    startPage={{
                                        page: 0,
                                        pageSize: 10
                                    }}
                                    details={{ name: undefined }}
                                >
                                    <CompanySelectionProvider company={null}>
                                        <CreateJobAdForm />
                                    </CompanySelectionProvider>
                                </CompanyPagingProvider>
                            </AddHeaderItemPopUp>
                        </Form.Allowed>
                        <ArchiveLink href={links.archive()} />
                    </div>
                }>
                <div className="row-list">
                    <CurrentJobAds jobAds={jobAds} config={config} />
                </div>
            </PageWrapper>
        ),
    })
}
