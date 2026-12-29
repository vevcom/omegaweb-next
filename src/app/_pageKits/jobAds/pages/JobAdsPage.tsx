import { jobAdRoutes } from '@/pageKits/jobAds/routes'
import CreateJobAdForm from '@/components/JobAds/CreateJobAdForm'
import { CreateJobAdSubmitter } from '@/components/JobAds/JobAdSubmitters'
import { Form } from '@/components/Form/Form'
import CurrentJobAds from '@/components/JobAds/CurrentJobAds'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { Paging } from '@/components/Paging/Paging'
import CompanySelectionProvider from '@/contexts/CompanySelection'
import { jobAdServerCapabilities } from '@/capabilities/careers/jobAds/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

/** The job ads list, rendered under the config's path on both Omega's site and the career site. */
export function jobAdsPage(config: JobAdPagesConfig) {
    return serverPage({
        route: jobAdRoutes(config).list,
        operation: () => jobAdServerCapabilities.readActive({}),
        metadata: () => ({ title: 'Jobbannonser' }),
        render: ({ data: jobAds }) => (
            <PageWrapper
                headerItem={
                    <div className="flex items-center gap-[1em]">
                        <Form.Allowed submitter={CreateJobAdSubmitter}>
                            <AddHeaderItemPopUp popUpKey={'jobAdForm'}>
                                <Paging.Provider
                                    paging={CompanyPaging}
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
                                </Paging.Provider>
                            </AddHeaderItemPopUp>
                        </Form.Allowed>
                        <ArchiveLink href={jobAdRoutes(config).archive.href} />
                    </div>
                }>
                <div className="row-list">
                    <CurrentJobAds jobAds={jobAds} config={config} />
                </div>
            </PageWrapper>
        ),
    })
}
