import CompanyUserSettings from './CompanyUserSettings'
import { getCompany } from '@/app/(careers)/career/companies/[nameAndId]/getCompany'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import SiteLink from '@/components/SiteLink/SiteLink'
import { companyUserServerCapabilities } from '@/capabilities/careers/companies/users/serverCapabilities'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import { Smorekopp } from '@/services/error'
import { displayDate } from '@/lib/dates/displayDate'
import { serverPage } from '@/app/ServerPage'
import { companyUserLib } from '@/services/careers/companies/users/lib'

const sectionClassName = `
    p-8 bg-base-200 border border-careers-line
    max-mobile:p-6
`

/** One user of a company: who they are, and the forms for changing it. */
const { page, generateMetadata } = serverPage({
    route: companyRoutes.company.users.user,
    operation: async ({ params }) => {
        const company = await getCompany(params.nameAndId.id)
        const companyUser = await companyUserServerCapabilities.read({
            params: { id: params.userNameAndId.id },
        })
        if (companyUser.companyId !== company.id) throw new Smorekopp('NOT FOUND')
        return { company, companyUser }
    },
    capabilities: ({ company, companyUser }) => {
        const ownership = { companyId: company.id, companyUserId: companyUser.id }
        return {
            update: { capability: companyUserCapabilities.update, authorizerData: ownership },
            updateRole: { capability: companyUserCapabilities.updateRole, authorizerData: ownership },
            destroy: { capability: companyUserCapabilities.destroy, authorizerData: ownership },
        }
    },
    metadata: ({ companyUser }) => ({ title: companyUserLib.fullName(companyUser) }),
    render: ({ data: { company, companyUser }, allowed, session }) => (
        <>
            <section className={sectionClassName}>
                <SiteLink to={companyRoutes.company(company).users} className="text-s text-base-content/80">
                    Alle brukere
                </SiteLink>
                <h2 className="mt-2 mb-6 text-l text-careers-navy">
                    {companyUserLib.fullName(companyUser)}
                </h2>
                <dl className="
                    grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-m
                    [&>dt]:text-base-content/80
                ">
                    <dt>E-post</dt>
                    <dd>{companyUser.email}{!companyUser.emailVerified && ' (ikke bekreftet)'}</dd>
                    <dt>Rolle</dt>
                    <dd>{companyUser.admin ? 'Administrator for bedriften' : 'Bruker'}</dd>
                    <dt>Status</dt>
                    <dd>{companyUser.active ? 'Aktiv' : 'Deaktivert'}</dd>
                    <dt>Passord</dt>
                    <dd>
                        {companyUser.credentials
                            ? `Sist endret ${displayDate(companyUser.credentials.credentialsUpdatedAt)}`
                            : 'Ikke valgt ennå'}
                    </dd>
                    <dt>Registrert</dt>
                    <dd>{displayDate(companyUser.createdAt)}</dd>
                </dl>
            </section>

            {Object.values(allowed).some(capability => capability.authorized) && (
                <section className={`
                    ${sectionClassName}
                    flex flex-col gap-8
                `}>
                    <CompanyUserSettings
                        companyUser={companyUser}
                        usersHref={companyRoutes.company(company).users.href}
                        viewerId={session.companyUser?.id}
                    />
                </section>
            )}
        </>
    ),
})

export default page
export { generateMetadata }
