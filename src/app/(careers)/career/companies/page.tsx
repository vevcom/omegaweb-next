import CompanyBrowser, { readCompanyBrowser } from './CompanyBrowser'
import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import HeaderItemLink from '@/components/HeaderItems/HeaderItemLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { serverPage } from '@/app/ServerPage'
import { faTools } from '@fortawesome/free-solid-svg-icons'

const { page, generateMetadata } = serverPage({
    route: companyRoutes.list,
    operation: ({ searchParams }) => readCompanyBrowser(searchParams.companyName),
    capabilities: () => ({
        administer: { capability: companyCapabilities.create },
    }),
    metadata: () => ({ title: 'Bedrifter' }),
    render: ({ data, allowed }) => (
        <PageWrapper headerItem={
            allowed.administer.authorized && (
                <HeaderItemLink href={careerAdminNavDef.href('companies')} label="Administrer" icon={faTools} />
            )
        }>
            <CompanyBrowser {...data} disableEditing />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
