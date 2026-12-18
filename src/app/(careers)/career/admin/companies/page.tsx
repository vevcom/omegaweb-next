import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import CompanyBrowser, { readCompanyBrowser } from '@/app/(careers)/career/companies/CompanyBrowser'
import { CreateCompanySubmitter } from '@/components/Company/CompanySubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session, searchParams }: PageOperationArgs) => {
        await careerAdminNavDef.authorize('companies', session)
        return readCompanyBrowser(searchParams)
    },
    metadata: () => ({ title: 'Bedrifter' }),
    render: ({ data }) => (
        <PageWrapper headerItem={
            <AddHeaderItemPopUp popUpKey="CreateCompany">
                <Form.Form
                    submitter={CreateCompanySubmitter}
                    title="Ny bedrift"
                    submitText="Lag"
                    refreshOnSuccess
                    closePopUpOnSuccess="CreateCompany"
                />
            </AddHeaderItemPopUp>
        }>
            <CompanyBrowser {...data} />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
