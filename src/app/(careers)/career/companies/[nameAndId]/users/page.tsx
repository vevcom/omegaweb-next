import { CreateCompanyUserField, CreateCompanyUserSubmitter } from './companyUserSubmitters'
import { getCompany } from '@/app/(careers)/career/companies/[nameAndId]/getCompany'
import { careerLinks } from '@/app/(careers)/links'
import { Form } from '@/components/Form/Declared/Form'
import SiteLink from '@/components/SiteLink/SiteLink'
import { companyUserOperations } from '@/services/careers/companies/users/operations'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const sectionClassName = `
    p-8 bg-base-200 border border-careers-line
    max-mobile:p-6
`

/** The users of a company, and the form for registering a new one. */
const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ nameAndId: string }>) => {
        const company = await getCompany(params.nameAndId)
        const companyUsers = await companyUserOperations.readOfCompany({ params: { companyId: company.id } })
        return { company, companyUsers }
    },
    capabilities: ({ company }) => ({
        canCreate: { capability: companyUserCapabilities.create, authorizerData: { companyId: company.id } },
    }),
    metadata: ({ company }) => ({ title: `Brukere i ${company.name}` }),
    render: ({ data: { company, companyUsers }, capabilities }) => (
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
                                    href={careerLinks.companyUser(company, companyUser)}
                                    className="text-m font-semibold text-careers-navy"
                                >
                                    {companyUser.firstname} {companyUser.lastname}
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

            {capabilities.canCreate.authorized && (
                <section className={sectionClassName}>
                    <CreateCompanyUserSubmitter
                        params={{ companyId: company.id }}
                        authorizerData={{ companyId: company.id }}
                        title="Registrer en bruker"
                        refreshOnSuccess
                        submitText="Registrer"
                    >
                        <CreateCompanyUserField kind="string" name="firstname" label="Fornavn" />
                        <CreateCompanyUserField kind="string" name="lastname" label="Etternavn" />
                        <CreateCompanyUserField kind="string" name="email" label="E-post" />
                        <CreateCompanyUserField kind="boolean" name="admin" label="Administrator for bedriften" />
                        <Form.Text>
                            <p>Brukeren får en e-post med en lenke for å velge passord.</p>
                        </Form.Text>
                    </CreateCompanyUserSubmitter>
                </section>
            )}
        </>
    ),
})

export default page
export { generateMetadata }
