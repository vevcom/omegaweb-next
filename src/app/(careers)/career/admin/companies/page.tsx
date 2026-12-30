import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import CompanyBrowser, { readCompanyBrowser } from '@/app/(careers)/career/companies/CompanyBrowser'
import { CreateCompanySubmitter } from '@/components/Company/CompanySubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { careerAdminRoutes } from '@/app/(careers)/career/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: careerAdminRoutes.companies,
    operation: async ({ session, searchParams }) => {
        await careerAdminNavDef.authorize('companies', session)
        return readCompanyBrowser(searchParams.companyName)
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
