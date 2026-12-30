import { jobAdPageKit } from '@/pageKits/jobAds/kit'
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

/** The job ads list, on both Omega's site and the career site. */
export const jobAdsPage = jobAdPageKit.page({
    route: 'list',
    operation: () => jobAdServerCapabilities.readActive({}),
    metadata: () => ({ title: 'Jobbannonser' }),
    render: ({ data: jobAds, mount, routes }) => (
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
                    <ArchiveLink href={routes.archive.href} />
                </div>
            }>
            <div className="row-list">
                <CurrentJobAds jobAds={jobAds} mount={mount} />
            </div>
        </PageWrapper>
    ),
})
