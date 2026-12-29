import { CreateCompanyUserSubmitter } from './CompanyUserSubmitters'
import { getCompany } from '@/app/(careers)/career/companies/[nameAndId]/getCompany'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SiteLink from '@/components/SiteLink/SiteLink'
import { companyUserServerCapabilities } from '@/capabilities/careers/companies/users/serverCapabilities'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import { serverPage } from '@/app/ServerPage'
import { companyUserLib } from '@/services/careers/companies/users/lib'

const sectionClassName = `
    p-8 bg-base-200 border border-careers-line
    max-mobile:p-6
`

/** The users of a company, and the form for registering a new one. */
const { page, generateMetadata } = serverPage({
    route: companyRoutes.company.users,
    operation: async ({ params }) => {
        const company = await getCompany(params.nameAndId.id)
        const companyUsers = await companyUserServerCapabilities.readOfCompany({ params: { companyId: company.id } })
        return { company, companyUsers }
    },
    capabilities: ({ company }) => ({
        create: { capability: companyUserCapabilities.create, authorizerData: { companyId: company.id } },
    }),
    metadata: ({ company }) => ({ title: `Brukere i ${company.name}` }),
    render: ({ data: { company, companyUsers }, allowed }) => (
        <>
            <section className={sectionClassName}>
                <h2 className="mb-6 text-l text-careers-navy">Brukere</h2>
                {companyUsers.length === 0 ? (
                    <p className="text-m text-base-content/80">Bedriften har ingen brukere ennå.</p>
                ) : (
                    <ul className="flex flex-col list-none divide-y divide-careers-line">
                        {companyUsers.map(companyUser => (
                            <li key={companyUser.id} className="flex flex-wrap items-baseline gap-x-4 py-3">
                                <SiteLink
                                    to={companyRoutes.company(company).users.user(companyUser)}
                                    className="text-m font-semibold text-careers-navy"
                                >
                                    {companyUserLib.fullName(companyUser)}
                                </SiteLink>
                                <span className="text-s text-base-content/80">{companyUser.email}</span>
                                {companyUser.admin && (
                                    <span className="text-s font-semibold text-careers-accent-dark">Administrator</span>
                                )}
                                {!companyUser.active && (
                                    <span className="text-s font-semibold text-warning">Deaktivert</span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {allowed.create.authorized && (
                <section className={sectionClassName}>
                    <Form.Form
                        submitter={Submitter.bind(CreateCompanyUserSubmitter, {
                            params: { companyId: company.id },
                            authorizerData: { companyId: company.id },
                        })}
                        title="Registrer en bruker"
                        refreshOnSuccess
                        submitText="Registrer"
                    />
                </section>
            )}
        </>
    ),
})

export default page
export { generateMetadata }
